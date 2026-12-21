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

// UC-02 login and session
export const LOGIN_IP_RATE_LIMIT = Object.freeze({ windowMinutes: 15, max: 20 }); // per IP
export const LOGIN_EMAIL_RATE_LIMIT = Object.freeze({ windowMinutes: 15, max: 10 }); // per email
export const ACCESS_TOKEN_MINUTES = 15;

// UC-24 password recovery (in memory, one Render instance; own counters, separate from resend)
export const FORGOT_IP_RATE_LIMIT = Object.freeze({ windowMinutes: 15, max: 10 }); // per IP
export const FORGOT_COOLDOWN_LIMIT = Object.freeze({ windowMinutes: 1, max: 1 }); // per email: one code per 60 seconds
export const FORGOT_HOURLY_LIMIT = Object.freeze({ windowMinutes: 60, max: 5 }); // per email: 5 codes per hour
export const RESET_IP_RATE_LIMIT = Object.freeze({ windowMinutes: 15, max: 10 }); // per IP (the 5-attempt code lock protects each code)
export const CHANGE_USER_RATE_LIMIT = Object.freeze({ windowMinutes: 15, max: 5 }); // per signed-in user id
export const CHANGE_IP_RATE_LIMIT = Object.freeze({ windowMinutes: 15, max: 20 }); // per IP

// UC-03 profile management
export const PROFILE_LIMITS = Object.freeze({
  textMin: 2, // department and degree program (free text, spec open decision 3)
  textMax: 100,
  semesterMin: 1,
  semesterMax: 12,
  bioMax: 500,
  teachingApproachMax: 500,
  listMaxItems: 10, // interests and strengths
  listItemMax: 30,
  skillsMax: 15, // offered, and wanted, each
  coursesMax: 15,
  availabilityMaxSlots: 28,
});
// Skill names (global). Checked after trim and collapsing repeated spaces.
export const CATALOG_NAME_RULES = Object.freeze({
  min: 2,
  max: 50,
  pattern: /^[\p{L}\p{N} .+#-]+$/u, // letters, digits, spaces and . + # - (so C++, C#, Node.js work)
});
// Course code and course name have their own rules (a code is short, a name can say Calculus & Analytic Geometry (I)).
export const COURSE_CODE_RULES = Object.freeze({
  min: 2,
  max: 20,
  pattern: /^[\p{L}\p{N} -]+$/u, // letters, digits, spaces and -
});
export const COURSE_NAME_RULES = Object.freeze({
  min: 2,
  max: 100,
  pattern: /^[\p{L}\p{N} .+#&(),-]+$/u, // letters, digits, spaces and . + # - & ( ) ,
});
export const CATALOG_SEARCH_LIMIT = 20; // results per search
export const CATALOG_CREATE_RATE_LIMIT = Object.freeze({ windowMinutes: 60, max: 20 }); // per student
export const AVAILABILITY_RULES = Object.freeze({
  stepMinutes: 30, // start and end are multiples of this, and it is the shortest slot
  timeZone: 'Asia/Karachi', // slots are a weekly template in Pakistan time
});
export const PICTURE_RULES = Object.freeze({
  extensions: Object.freeze({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }),
  maxBytes: 5 * 1024 * 1024, // 5 MB
  uploadUrlSeconds: 300, // presigned upload URL lifetime
  downloadUrlSeconds: 300, // presigned picture URL lifetime
});
export const PICTURE_CONTENT_TYPES = Object.freeze(Object.keys(PICTURE_RULES.extensions));
// The 12 items behind completionPercent (each filled item counts once).
export const PROFILE_ITEMS = Object.freeze([
  'picture',
  'department',
  'degreeProgram',
  'semester',
  'courses',
  'skillsOffered',
  'skillsWanted',
  'availability',
  'bio',
  'interests',
  'strengths',
  'teachingApproach',
]);
// These five make is_complete true; the rest only raise the percentage.
export const REQUIRED_PROFILE_ITEMS = Object.freeze([
  'department',
  'degreeProgram',
  'semester',
  'courses',
  'skillsOffered',
]);
// What each action needs, used by missingFor(profile, feature) (UC-05 and UC-09 call it).
export const FEATURE_REQUIREMENTS = Object.freeze({
  TUTORING_GIG: Object.freeze(['courses', 'availability']),
  FREELANCE_GIG: Object.freeze(['skillsOffered']),
  BARTER: Object.freeze(['skillsOffered']),
});

export const REFRESH_TOKEN_DAYS = 7;
export const JWT_ALGORITHM = 'HS256'; // signed with this and verified with only this (no "alg" switching)
export const ACCESS_COOKIE = Object.freeze({ name: 'access', path: '/' });
export const REFRESH_COOKIE = Object.freeze({ name: 'refresh', path: '/api/auth' }); // sent only to the auth routes
