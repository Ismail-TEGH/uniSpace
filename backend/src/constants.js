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
