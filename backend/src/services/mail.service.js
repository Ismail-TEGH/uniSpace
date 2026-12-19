// Sends email through SMTP (Nodemailer): Brevo, or Gmail as a fallback, chosen in .env.
// Only this file knows about the mail provider.
// The transporter is built on first use, so importing this file needs no env values.
import nodemailer from 'nodemailer';
import { OTP_EXPIRY_MINUTES } from '../constants.js';

// Nodemailer's defaults wait 2 minutes to connect and 30 s for the greeting. If the network
// blocks the SMTP server the request hangs, and the Next.js proxy gives up first (ECONNRESET).
// Short timeouts turn a hang into an error, which becomes 502 EMAIL_SEND_FAILED.
const CONNECTION_TIMEOUT_MS = 10_000;
const GREETING_TIMEOUT_MS = 10_000;
const SOCKET_TIMEOUT_MS = 15_000;

// The provider comes from .env, so moving from Gmail to Brevo needs no code change (decision 0003).
// An empty value in .env counts as "not set" and falls back to the Gmail default.
//   secure=true  -> TLS from the first byte (port 465)
//   secure=false -> starts plain, then upgrades with STARTTLS (port 587, what Brevo uses)
export const getSmtpSettings = () => ({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: Number(process.env.SMTP_PORT) || 465,
  secure: (process.env.SMTP_SECURE || 'true').toLowerCase() === 'true',
});

// Also used by scripts/smtp-test.js, so the script tests exactly the settings the app uses.
export const createTransporter = () =>
  nodemailer.createTransport({
    ...getSmtpSettings(),
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: CONNECTION_TIMEOUT_MS, // opening the TCP connection
    greetingTimeout: GREETING_TIMEOUT_MS, // waiting for the server's hello
    socketTimeout: SOCKET_TIMEOUT_MS, // no data in either direction
  });

let transporter;
const getTransporter = () => (transporter ??= createTransporter());

// Local development helper: needs BOTH NODE_ENV=development and DEV_LOG_OTP=true.
// An unset NODE_ENV (common on servers) does not count as development.
// Called before sending, so the code is visible even if SMTP is down.
function devLogCode(label, to, code) {
  if (process.env.NODE_ENV === 'development' && process.env.DEV_LOG_OTP === 'true') {
    console.log(`[dev] ${label} for ${to}: ${code}`);
  }
}

// Throws if the email could not be sent; the caller decides what that means (never swallowed here).
export async function sendOtpEmail(to, code) {
  devLogCode('OTP', to, code);
  await getTransporter().sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject: 'Your UniSpace verification code',
    text: `Your UniSpace verification code is ${code}. It is valid for ${OTP_EXPIRY_MINUTES} minutes. If you did not register, ignore this email.`,
  });
}

// Security email (UC-24): always sent, whatever the notification settings (Req 65).
export async function sendPasswordChangedEmail(to) {
  await getTransporter().sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject: 'Your UniSpace password was changed',
    text: 'The password of your UniSpace account was just changed, and you were signed out of your other devices. If this was not you, reset your password now with "Forgot password?" on the login page.',
  });
}

// Security email (UC-24): always sent, whatever the notification settings (Req 65).
export async function sendResetCodeEmail(to, code) {
  devLogCode('reset code', to, code);
  await getTransporter().sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject: 'Your UniSpace password reset code',
    text: `Your UniSpace password reset code is ${code}. It is valid for ${OTP_EXPIRY_MINUTES} minutes. If you did not ask to reset your password, ignore this email; your password has not changed.`,
  });
}
