import { z } from 'zod'

const email = z.string().trim().toLowerCase().max(190).pipe(z.email('Enter a valid email address'))

// bcrypt only reads the first 72 bytes, so longer passwords are refused.
export const newPassword = z
  .string()
  .min(8, 'Use at least 8 characters')
  .refine((v) => Buffer.byteLength(v, 'utf8') <= 72, 'Password is too long')

export const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ]{7,20}$/, 'Enter a valid phone number')

// strictObject rejects unknown fields, so nobody can slip in "role" or "isAdmin".
export const registerSchema = z.strictObject({
  fullName: z.string().trim().min(2, 'Enter your name').max(120),
  email,
  phone: phone.optional(),
  password: newPassword,
  acceptTerms: z.literal(true, 'You must accept the terms and conditions'),
})

export const loginSchema = z.strictObject({
  email,
  password: z.string().min(1, 'Enter your password').max(200),
})

export const profileSchema = z.strictObject({
  fullName: z.string().trim().min(2, 'Enter your name').max(120),
  phone: phone.optional(),
})

export const passwordChangeSchema = z.strictObject({
  currentPassword: z.string().min(1, 'Enter your current password').max(200),
  newPassword,
})
