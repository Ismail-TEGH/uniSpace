// Sends email through Gmail SMTP (Nodemailer). Only this file knows about the mail provider.
// The transporter is built on first use, so importing this file needs no env values.
import nodemailer from 'nodemailer';
import { OTP_EXPIRY_MINUTES } from '../constants.js';

let transporter;
const getTransporter = () => {
  transporter ??= nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transporter;
};

// Throws if the email could not be sent; the caller decides what that means (never swallowed here).
export async function sendOtpEmail(to, code) {
  await getTransporter().sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject: 'Your UniSpace verification code',
    text: `Your UniSpace verification code is ${code}. It is valid for ${OTP_EXPIRY_MINUTES} minutes. If you did not register, ignore this email.`,
  });
}
