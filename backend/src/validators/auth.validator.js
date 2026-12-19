// Validation at the boundary: bad input is rejected here, before any service or database work.
import { z } from 'zod';

// Trim and lower-case first, then check the format (Req 38: one spelling per email).
const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address'));

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters') // bcrypt reads only the first 72 bytes
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a digit');

export const verifyOtpSchema = z.object({
  email,
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit code'),
});

export const resendOtpSchema = z.object({ email });

export const forgotPasswordSchema = z.object({ email });

// The password rules run here, before the service, so a weak password never costs a code attempt.
export const resetPasswordSchema = z.object({
  email,
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit code'),
  newPassword: password,
});

// The current password only needs a shape check (a wrong one is CURRENT_PASSWORD_WRONG, no rule hints).
export const changePasswordSchema = z.object({
  currentPassword: z
    .string()
    .min(1, 'Enter your current password')
    .max(72, 'Password must be at most 72 characters'),
  newPassword: password,
});

// Login only checks the shape. The register password rules are not applied here, so a wrong
// or old password gets INVALID_CREDENTIALS and never a hint about the rules.
export const loginSchema = z.object({
  email,
  password: z
    .string()
    .min(1, 'Enter your password')
    .max(72, 'Password must be at most 72 characters'),
});

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(100, 'Name is too long'),
  email,
  password,
});
