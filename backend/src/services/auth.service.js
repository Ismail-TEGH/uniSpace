// Business rules for registration and email verification (UC-01).
import bcrypt from 'bcryptjs';
import { createHmac, randomInt } from 'node:crypto';
import prisma from '../db/index.js';
import ApiError from '../utils/ApiError.js';
import { BCRYPT_COST, OTP_EXPIRY_MINUTES, PERSONAL_EMAIL_DOMAINS } from '../constants.js';
import { sendOtpEmail } from './mail.service.js';

// 6 random digits from a cryptographic source (not Math.random), zero-padded.
export const generateOtp = () => String(randomInt(0, 1_000_000)).padStart(6, '0');

// HMAC-SHA256 with a server secret. A leaked table alone cannot be reversed by trying all 1,000,000 codes.
// Task 4 (verify-otp) uses the same function to compare.
export const hashOtp = (code) => {
  if (!process.env.OTP_SECRET) throw new Error('OTP_SECRET is not set');
  return createHmac('sha256', process.env.OTP_SECRET).update(code).digest('hex');
};

// Decides which university the email belongs to, or throws the matching 422.
async function findUniversityForEmail(email) {
  const domain = email.split('@')[1];
  if (PERSONAL_EMAIL_DOMAINS.includes(domain)) {
    throw new ApiError(422, 'PERSONAL_EMAIL', 'Use your university email, not a personal one');
  }
  const row = await prisma.universityDomain.findUnique({
    where: { domain },
    include: { university: true },
  });
  if (!row) {
    throw new ApiError(422, 'DOMAIN_NOT_APPROVED', 'This university is not on UniSpace yet');
  }
  if (!row.isActive || !row.university.isActive) {
    throw new ApiError(422, 'UNIVERSITY_INACTIVE', 'This university is not active right now');
  }
  return row.universityId;
}

// One transaction: create or replace the unverified account, retire old codes, store the new code hash.
async function saveAccount({ fullName, email, passwordHash, universityId, codeHash }) {
  return prisma.$transaction(async (tx) => {
    // Lock the user row first (global lock order: user before OTP), so two registers of one email queue up.
    const existing = await tx.$queryRaw`
      SELECT id, is_verified FROM user_account WHERE email = ${email} FOR UPDATE`;

    let user;
    if (existing.length > 0) {
      if (existing[0].is_verified) {
        throw new ApiError(409, 'EMAIL_EXISTS', 'This email is already registered');
      }
      // Unverified: the newest registration wins, so a stranger cannot squat someone's email.
      user = await tx.userAccount.update({
        where: { id: existing[0].id },
        data: { fullName, passwordHash },
      });
    } else {
      user = await tx.userAccount.create({
        data: { fullName, email, passwordHash, universityId },
      });
    }

    // A new code supersedes older unused ones.
    await tx.otpCode.updateMany({
      where: { userId: user.id, purpose: 'VERIFY_EMAIL', usedAt: null },
      data: { usedAt: new Date() },
    });
    await tx.otpCode.create({
      data: {
        universityId: user.universityId,
        userId: user.id,
        purpose: 'VERIFY_EMAIL',
        codeHash,
        expiresAt: new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000),
      },
    });
    return user;
  });
}

export async function register({ fullName, email, password }) {
  const universityId = await findUniversityForEmail(email);

  // Slow on purpose (bcrypt), so it runs before the transaction and never holds a lock.
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const code = generateOtp();
  const args = { fullName, email, passwordHash, universityId, codeHash: hashOtp(code) };

  let user;
  try {
    user = await saveAccount(args);
  } catch (err) {
    // Two requests created the same email at once: the unique key stopped one (P2002).
    // Retry once; it now finds the row and takes the update path (or EMAIL_EXISTS if verified).
    if (err.code !== 'P2002') throw err;
    user = await saveAccount(args);
  }

  // After commit: if sending fails the account stays saved and the student can use resend.
  try {
    await sendOtpEmail(email, code);
  } catch (err) {
    console.error('OTP email failed:', err);
    throw new ApiError(
      502,
      'EMAIL_SEND_FAILED',
      'We could not send the code. Please request a new one.',
    );
  }

  return { user: { id: user.id, email: user.email, status: user.status } };
}
