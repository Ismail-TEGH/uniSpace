// Fixed values shared across the backend. See docs/srs for where each rule comes from.
export const CURRENCY = Object.freeze({ CC: 'CC', RC: 'RC' }); // Campus Credits, Real Coin

export const BOOKING_RESPONSE_HOURS = 6; // provider has 6 hours to answer a request
export const REMINDER_HOURS = Object.freeze([24, 48]); // reminders to confirm completion
export const ESCALATE_UNCONFIRMED_HOURS = 72; // unconfirmed booking goes to the admin

// UC-01 registration
export const BCRYPT_COST = 12; // password hashing work factor
export const OTP_EXPIRY_MINUTES = 10;
// Told apart from unknown domains so the student sees the right design state (spec open decision 3).
export const PERSONAL_EMAIL_DOMAINS = Object.freeze([
  'gmail.com',
  'yahoo.com',
  'outlook.com',
  'hotmail.com',
  'icloud.com',
]);
// In-memory limits, fine for one Render instance (spec open decision 5).
export const REGISTER_RATE_LIMIT = Object.freeze({ windowMinutes: 15, max: 10 }); // per IP
export const VERIFY_RATE_LIMIT = Object.freeze({ windowMinutes: 15, max: 10 }); // per IP
export const RESEND_IP_RATE_LIMIT = Object.freeze({ windowMinutes: 15, max: 10 }); // per IP, stops one IP spamming many emails
export const RESEND_COOLDOWN_LIMIT = Object.freeze({ windowMinutes: 1, max: 1 }); // per email: one code per 60 seconds
export const RESEND_HOURLY_LIMIT = Object.freeze({ windowMinutes: 60, max: 5 }); // per email: 5 codes per hour
export const OTP_MAX_ATTEMPTS = 5; // the 5th wrong code locks the OTP (chk_otp_attempts allows 0..5)
export const WELCOME_BONUS_KEY = 'welcome_bonus'; // setting key
