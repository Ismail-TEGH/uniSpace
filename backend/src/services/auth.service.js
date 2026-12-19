// Business rules for registration, email verification (UC-01), login and sessions (UC-02),
// and password recovery and change (UC-24).
import bcrypt from 'bcryptjs';
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import prisma from '../db/index.js';
import ApiError from '../utils/ApiError.js';
import {
  BCRYPT_COST,
  CURRENCY,
  OTP_EXPIRY_MINUTES,
  OTP_MAX_ATTEMPTS,
  PERSONAL_EMAIL_DOMAINS,
  WELCOME_BONUS_KEY,
} from '../constants.js';
import { verifyRefreshToken } from '../utils/session.js';
import { sendOtpEmail, sendPasswordChangedEmail, sendResetCodeEmail } from './mail.service.js';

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

// Inside a transaction: a new code supersedes older unused ones, then the new hash is stored.
// Shared by register and resend so both follow the same rule.
async function replaceOtp(tx, { id, universityId }, codeHash, purpose = 'VERIFY_EMAIL') {
  await tx.otpCode.updateMany({
    where: { userId: id, purpose, usedAt: null },
    data: { usedAt: new Date() },
  });
  await tx.otpCode.create({
    data: {
      universityId,
      userId: id,
      purpose,
      codeHash,
      expiresAt: new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000),
    },
  });
}

// One transaction: create the unverified account (or reuse an existing one), retire old codes, store the new code hash.
async function saveAccount({ fullName, email, passwordHash, universityId, codeHash }) {
  return prisma.$transaction(async (tx) => {
    // Lock the user row first (global lock order: user before OTP), so two registers of one email queue up.
    const existing = await tx.$queryRaw`
      SELECT id, university_id, is_verified FROM user_account WHERE email = ${email} FOR UPDATE`;

    let user;
    const alreadyPending = existing.length > 0; // an unverified account for this email already exists
    if (alreadyPending) {
      if (existing[0].is_verified) {
        throw new ApiError(409, 'EMAIL_EXISTS', 'This email is already registered');
      }
      // Unverified: the first registration keeps its name and password. A second request only
      // gets a new code (same as resend). Otherwise a stranger who knows the email could
      // register it with their own password, and the real owner would verify THAT account.
      // Same shape as a new account, so the 201 body is identical (email is already normalized).
      user = {
        id: existing[0].id,
        universityId: existing[0].university_id,
        email,
        status: 'UNVERIFIED',
      };
    } else {
      user = await tx.userAccount.create({
        data: { fullName, email, passwordHash, universityId },
      });
    }

    await replaceOtp(tx, user, codeHash);
    return { user, alreadyPending };
  });
}

export async function register({ fullName, email, password }) {
  const universityId = await findUniversityForEmail(email);

  // Slow on purpose (bcrypt), so it runs before the transaction and never holds a lock.
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const code = generateOtp();
  const args = { fullName, email, passwordHash, universityId, codeHash: hashOtp(code) };

  let saved;
  try {
    saved = await saveAccount(args);
  } catch (err) {
    // Two requests created the same email at once: the unique key stopped one (P2002).
    // Retry once; it now finds the row and takes the update path (or EMAIL_EXISTS if verified).
    if (err.code !== 'P2002') throw err;
    saved = await saveAccount(args);
  }
  const { user, alreadyPending } = saved;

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

  return { user: { id: user.id, email: user.email, status: user.status }, alreadyPending };
}

// Always resolves the same way for the caller, so the answer never reveals whether an email is registered.
// Only the mail failure is visible (502), and only an unverified account can reach it.
export async function resendOtp({ email }) {
  const code = generateOtp();
  const codeHash = hashOtp(code);

  const shouldSend = await prisma.$transaction(async (tx) => {
    // Lock the user row first (global lock order), so a resend and a verify of one account queue up.
    const users = await tx.$queryRaw`
      SELECT id, university_id, is_verified FROM user_account WHERE email = ${email} FOR UPDATE`;
    if (users.length === 0 || users[0].is_verified) return false; // nothing to send, say nothing
    await replaceOtp(tx, { id: users[0].id, universityId: users[0].university_id }, codeHash);
    return true;
  });

  // After commit, same as register: a failed send leaves the new code saved and the student can try again.
  if (shouldSend) {
    try {
      await sendOtpEmail(email, code);
    } catch (err) {
      console.error('OTP resend email failed:', err);
      throw new ApiError(
        502,
        'EMAIL_SEND_FAILED',
        'We could not send the code. Please try again in a minute.',
      );
    }
  }
}

// UC-24. The caller always gets the same answer, so it never reveals whether an email is registered:
// an unknown email and the admin (no university, so no code can be stored) just return. The mail is
// sent after the commit and NOT awaited: waiting for it (or answering 502) would make a real account
// slower or different. A failed send is logged, and the student asks again after the cooldown.
export async function forgotPassword({ email }) {
  const code = generateOtp();
  const codeHash = hashOtp(code);

  const shouldSend = await prisma.$transaction(async (tx) => {
    // Lock the user row first (global lock order), so two requests for one account queue up.
    const users = await tx.$queryRaw`
      SELECT id, university_id FROM user_account WHERE email = ${email} FOR UPDATE`;
    if (users.length === 0 || !users[0].university_id) return false;
    await replaceOtp(
      tx,
      { id: users[0].id, universityId: users[0].university_id },
      codeHash,
      'RESET_PASSWORD',
    );
    return true;
  });

  if (shouldSend) {
    sendResetCodeEmail(email, code).catch((err) => {
      console.error('Reset code email failed:', err);
    });
  }
}

// A real bcrypt hash of a random string, made once at the same cost as real hashes. An unknown
// email is compared against it, so "no such account" takes as long as "wrong password".
const DUMMY_HASH = bcrypt.hashSync(randomBytes(16).toString('hex'), BCRYPT_COST);

// Order of checks (spec): find the account, check the password, and only then the account state.
// A wrong password never reveals whether the account is unverified, suspended or in an inactive university.
export async function login({ email, password }) {
  const user = await prisma.userAccount.findUnique({
    where: { email },
    include: { university: { select: { isActive: true } } },
  });

  const passwordOk = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !passwordOk) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is not correct');
  }

  assertCanSignIn(user);
  return user;
}

// The account-state checks, shared by login and refresh (Req 39: refresh checks them again).
function assertCanSignIn(user) {
  if (!user.isVerified) {
    throw new ApiError(403, 'ACCOUNT_NOT_VERIFIED', 'Verify your email before logging in');
  }
  if (user.status === 'SUSPENDED') {
    throw new ApiError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended');
  }
  // The admin has no university (Req 39), so only students are checked.
  if (user.role === 'STUDENT' && !user.university?.isActive) {
    throw new ApiError(403, 'UNIVERSITY_INACTIVE', 'This university is not active right now');
  }
}

const unauthorized = () => new ApiError(401, 'UNAUTHORIZED', 'Please log in again');

// Checks the refresh cookie and returns the user to re-issue cookies for. The database decides
// role and universityId again, so a change since login (or a suspension) takes effect here.
export async function refresh(token) {
  if (!token) throw unauthorized();
  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    throw unauthorized(); // expired, tampered, or signed with another secret (an access token)
  }

  const user = await prisma.userAccount.findUnique({
    where: { id: payload.sub },
    include: { university: { select: { isActive: true } } },
  });
  // A version mismatch means logout, suspension or a password change ended this token.
  if (!user || !user.isVerified || user.tokenVersion !== payload.tv) throw unauthorized();
  assertCanSignIn(user);
  return user;
}

// Ends every refresh token of the user with one atomic increment. Only a token whose version is still
// current may do it, so a stale copy cannot be replayed to log the user out again. Never throws on a
// bad cookie: logout always succeeds from the browser's point of view.
export async function logout(token) {
  if (!token) return;
  let payload;
  try {
    payload = verifyRefreshToken(token, { ignoreExpiration: true });
  } catch {
    return;
  }
  await prisma.userAccount.updateMany({
    where: { id: payload.sub, tokenVersion: payload.tv },
    data: { tokenVersion: { increment: 1 } },
  });
}

export async function getMe(userId) {
  const user = await prisma.userAccount.findUnique({
    where: { id: userId },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      university: { select: { name: true } },
    },
  });
  if (!user) throw unauthorized();
  const { university, ...rest } = user;
  return { user: { ...rest, universityName: university?.name ?? null } };
}

// Failures the verify transaction can report. They are returned (not thrown) inside the transaction,
// so the transaction still commits and the "attempts + 1" write survives. We throw after the commit.
const VERIFY_FAILURES = {
  OTP_INVALID: [422, 'The code is not correct'],
  OTP_LOCKED: [422, 'Too many wrong codes. Request a new code.'],
  OTP_EXPIRED: [422, 'This code has expired. Request a new code.'],
  ALREADY_VERIFIED: [409, 'This account is already verified'],
};

const sameHash = (a, b) => {
  const x = Buffer.from(a, 'hex');
  const y = Buffer.from(b, 'hex');
  return x.length === y.length && timingSafeEqual(x, y);
};

// Marks the account verified and ACTIVE, creates its wallet and gives the welcome bonus.
// Runs inside the caller's transaction (tx), so it commits or rolls back with the caller's own writes.
// Used by verifyOtp now and by resetPassword (unverified accounts) later: one bonus rule, one place.
// `user` is a raw row with `id` and `university_id`. Returns the updated user_account row.
async function activateAccount(tx, user) {
  const setting = await tx.setting.findUnique({ where: { key: WELCOME_BONUS_KEY } });
  const bonus = Number(setting?.value);
  if (!Number.isInteger(bonus) || bonus < 0) {
    throw new Error(`Setting ${WELCOME_BONUS_KEY} is missing or not a whole number`);
  }

  const activated = await tx.userAccount.update({
    where: { id: user.id },
    data: { isVerified: true, status: 'ACTIVE' },
  });
  const wallet = await tx.wallet.create({
    data: { universityId: user.university_id, userId: user.id, campusCredits: bonus },
  });
  if (bonus > 0) {
    await tx.walletTransaction.create({
      data: {
        universityId: user.university_id,
        walletId: wallet.id,
        currency: CURRENCY.CC,
        amount: bonus,
        direction: 'CREDIT',
        reason: 'WELCOME_BONUS',
        idempotencyKey: `welcome:${user.id}`,
      },
    });
  }
  return activated;
}

export async function verifyOtp({ email, code }) {
  const outcome = await prisma.$transaction(async (tx) => {
    // Lock order (Table 3.25): user first, then the OTP row. Parallel verifies of one account queue here.
    const users = await tx.$queryRaw`
      SELECT id, university_id, is_verified FROM user_account WHERE email = ${email} FOR UPDATE`;
    if (users.length === 0) return { failure: 'OTP_INVALID' }; // same answer as a wrong code: reveals nothing
    const user = users[0];
    if (user.is_verified) return { failure: 'ALREADY_VERIFIED' };

    const otps = await tx.$queryRaw`
      SELECT id, code_hash, expires_at, attempts FROM otp_code
      WHERE user_id = ${user.id}::uuid AND purpose = 'VERIFY_EMAIL' AND used_at IS NULL
      ORDER BY created_at DESC LIMIT 1 FOR UPDATE`;
    if (otps.length === 0) return { failure: 'OTP_INVALID' }; // no live code: the student uses resend
    const otp = otps[0];

    // State checks happen after the locks, on fresh data.
    if (otp.attempts >= OTP_MAX_ATTEMPTS) return { failure: 'OTP_LOCKED' };
    if (new Date() > otp.expires_at) return { failure: 'OTP_EXPIRED' };

    if (!sameHash(hashOtp(code), otp.code_hash)) {
      const attempts = otp.attempts + 1;
      await tx.otpCode.update({ where: { id: otp.id }, data: { attempts } });
      return { failure: attempts >= OTP_MAX_ATTEMPTS ? 'OTP_LOCKED' : 'OTP_INVALID' };
    }

    // Correct code: everything below commits together or not at all.
    await tx.otpCode.update({ where: { id: otp.id }, data: { usedAt: new Date() } });
    const verified = await activateAccount(tx, user);
    return { user: verified };
  });

  if (outcome.failure) {
    const [status, message] = VERIFY_FAILURES[outcome.failure];
    throw new ApiError(status, outcome.failure, message);
  }
  // The full row (with role, universityId, tokenVersion) so the controller can sign the student in.
  return outcome.user;
}

// UC-24. A signed-in student changes the password. The user id comes from the access token.
// Returns the updated row so the controller can re-issue this device's cookies with the new token_version.
export async function changePassword(userId, { currentPassword, newPassword }) {
  // Slow on purpose (bcrypt), so it runs before the transaction and never holds the lock.
  const newHash = await bcrypt.hash(newPassword, BCRYPT_COST);

  const outcome = await prisma.$transaction(async (tx) => {
    const users = await tx.$queryRaw`
      SELECT id, email, password_hash FROM user_account WHERE id = ${userId}::uuid FOR UPDATE`;
    if (users.length === 0) return { failure: unauthorized() };
    const user = users[0];

    // State check after the lock, on fresh data. A refusal writes nothing.
    // This bcrypt compare (about 250 ms) runs while the user row is locked, because it needs the locked
    // row's hash. Accepted: the limiter (5 per 15 minutes per user) bounds it, and it stays well under
    // Prisma's 5 s transaction timeout.
    if (!(await bcrypt.compare(currentPassword, user.password_hash))) {
      return {
        failure: new ApiError(
          422,
          'CURRENT_PASSWORD_WRONG',
          'Your current password is not correct',
        ),
      };
    }
    if (newPassword === currentPassword) {
      return {
        failure: new ApiError(
          422,
          'SAME_PASSWORD',
          'The new password must be different from the current one',
        ),
      };
    }

    // Atomic increment ends the refresh tokens of every other device (UC-02 token_version).
    const updated = await tx.userAccount.update({
      where: { id: user.id },
      data: {
        passwordHash: newHash,
        passwordChangedAt: new Date(),
        tokenVersion: { increment: 1 },
      },
    });
    return { user: updated };
  });

  if (outcome.failure) throw outcome.failure;

  // After commit, not awaited: the password already changed, so a failed mail is only logged.
  sendPasswordChangedEmail(outcome.user.email).catch((err) => {
    console.error('Password changed email failed:', err);
  });
  return outcome.user;
}

// UC-24. Code check and new password in one transaction. Lock order (Table 3.25): user, then the code row.
// Every failure is the same shape as verifyOtp: returned inside the transaction so "attempts + 1" commits.
export async function resetPassword({ email, code, newPassword }) {
  // Slow on purpose (bcrypt), so it runs before the transaction and never holds a lock. It also runs for
  // an unknown email, so "no such account" takes as long as "wrong code".
  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST);

  const outcome = await prisma.$transaction(async (tx) => {
    const users = await tx.$queryRaw`
      SELECT id, university_id, is_verified FROM user_account WHERE email = ${email} FOR UPDATE`;
    if (users.length === 0) return { failure: 'OTP_INVALID' }; // same answer as a wrong code
    const user = users[0];

    const otps = await tx.$queryRaw`
      SELECT id, code_hash, expires_at, attempts FROM otp_code
      WHERE user_id = ${user.id}::uuid AND purpose = 'RESET_PASSWORD' AND used_at IS NULL
      ORDER BY created_at DESC LIMIT 1 FOR UPDATE`;
    if (otps.length === 0) return { failure: 'OTP_INVALID' }; // none, or already used (also the admin)
    const otp = otps[0];

    // State checks after the locks, on fresh data. Locked and expired add no attempt.
    if (otp.attempts >= OTP_MAX_ATTEMPTS) return { failure: 'OTP_LOCKED' };
    if (new Date() > otp.expires_at) return { failure: 'OTP_EXPIRED' };

    if (!sameHash(hashOtp(code), otp.code_hash)) {
      const attempts = otp.attempts + 1;
      await tx.otpCode.update({ where: { id: otp.id }, data: { attempts } });
      return { failure: attempts >= OTP_MAX_ATTEMPTS ? 'OTP_LOCKED' : 'OTP_INVALID' };
    }

    // Correct code: all of this commits together or not at all.
    await tx.otpCode.update({ where: { id: otp.id }, data: { usedAt: new Date() } });
    // Atomic increment ends every refresh token of every device (UC-02 token_version).
    await tx.userAccount.update({
      where: { id: user.id },
      data: { passwordHash, passwordChangedAt: new Date(), tokenVersion: { increment: 1 } },
    });
    // The code proved the student owns the inbox, so an unverified account is verified too (spec Decisions).
    if (!user.is_verified) await activateAccount(tx, user);
    return {};
  });

  if (outcome.failure) {
    const [status, message] = VERIFY_FAILURES[outcome.failure];
    throw new ApiError(status, outcome.failure, message);
  }

  // After commit, not awaited: the password already changed, so a failed mail is only logged.
  sendPasswordChangedEmail(email).catch((err) => {
    console.error('Password changed email failed:', err);
  });
}
