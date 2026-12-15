// Tests the SMTP login and sends one real test email, using the same settings as the app.
// Run from backend/:  npm run smtp:test -- someone@uog.edu.pk
// Reads SMTP_* and MAIL_FROM from backend/.env. Never prints the password.
import 'dotenv/config';
import { createTransporter, getSmtpSettings } from '../src/services/mail.service.js';

const to = process.argv[2];
if (!to) {
  console.error('Usage: npm run smtp:test -- <recipient email>');
  process.exit(1);
}

const { host, port, secure } = getSmtpSettings();
console.log(`Server: ${host}:${port} (secure=${secure})`);
console.log(
  'SMTP_USER set:',
  !!process.env.SMTP_USER,
  '| SMTP_PASS length:',
  (process.env.SMTP_PASS || '').length,
);
console.log('MAIL_FROM:', process.env.MAIL_FROM || '(not set, using SMTP_USER)');

const transporter = createTransporter();
try {
  await transporter.verify();
  console.log('1) SMTP login OK');
  const info = await transporter.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject: 'UniSpace SMTP test',
    text: 'If you see this, email works.',
  });
  console.log('2) Sent:', info.response);
} catch (e) {
  console.error('FAILED:', e.code, e.message);
  process.exit(1);
}
