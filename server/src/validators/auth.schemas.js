/**
 * Request bodies for /api/auth. Same rules and messages as the Phase 4 forms
 * (passwordProblem and isValidEmail come from src/utils/validation.js).
 */
import { z } from 'zod'
import { isValidEmail, passwordProblem } from '../shared/rules.js'
import { text } from './common.js'

const email = z
  .string({ error: 'Enter your email.' })
  .trim()
  .toLowerCase()
  .min(1, { error: 'Enter your email.' })
  .refine(isValidEmail, { error: 'Enter a valid email address, for example name@kfupm.edu.sa.' })

// bcrypt only uses the first 72 bytes, so longer passwords are refused instead of silently cut.
const newPassword = z
  .string({ error: 'Enter a password.' })
  .max(72, { error: 'Use at most 72 characters.' })
  .superRefine((value, ctx) => {
    const problem = passwordProblem(value)
    if (problem) ctx.addIssue({ code: 'custom', message: problem })
  })

export const registerSchema = z
  .object({
    name: text('your name', 80),
    email,
    password: newPassword,
    confirm: z.string({ error: 'Re-enter your password.' }).min(1, { error: 'Re-enter your password.' }),
  })
  .refine((b) => b.password === b.confirm, { error: 'The passwords do not match.', path: ['confirm'] })

export const loginSchema = z.object({
  email: z.string({ error: 'Enter your email and password.' }).trim().toLowerCase().min(1, { error: 'Enter your email and password.' }),
  password: z.string({ error: 'Enter your email and password.' }).min(1, { error: 'Enter your email and password.' }),
})

export const updateMeSchema = z.object({
  name: text('your name', 80),
})

export const changePasswordSchema = z
  .object({
    current: z.string({ error: 'Enter your current password.' }).min(1, { error: 'Enter your current password.' }),
    password: newPassword,
    confirm: z.string({ error: 'Re-enter the new password.' }).min(1, { error: 'Re-enter the new password.' }),
  })
  .refine((b) => b.password === b.confirm, { error: 'The new passwords do not match.', path: ['confirm'] })
  .refine((b) => b.password !== b.current, { error: 'Choose a password different from the current one.', path: ['password'] })
