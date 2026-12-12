// Fixed values shared across the backend. See docs/srs for where each rule comes from.
export const CURRENCY = Object.freeze({ CC: 'CC', RC: 'RC' }); // Campus Credits, Real Coin

export const BOOKING_RESPONSE_HOURS = 6; // provider has 6 hours to answer a request
export const REMINDER_HOURS = Object.freeze([24, 48]); // reminders to confirm completion
export const ESCALATE_UNCONFIRMED_HOURS = 72; // unconfirmed booking goes to the admin
