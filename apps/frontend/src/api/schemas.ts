import { z } from 'zod'
import { DEPARTMENTS } from './types'

export const loginSchema = z.object({
  email: z.email('Enter a valid email.'),
  password: z.string(),
})

export const lineItemSchema = z.object({
  itemId: z.string().nullable(),
  description: z.string().trim(),
  quantity: z.number().min(0),
  unitPrice: z.number().min(0),
})

/** Saving a draft only needs a title. */
export const draftRequestSchema = z.object({
  title: z.string().trim().min(1, 'Add a short title.'),
  department: z.enum(DEPARTMENTS),
  vendorId: z.string().nullable(),
  neededBy: z.string().nullable(),
  justification: z.string().trim(),
  lines: z.array(lineItemSchema),
})

/** Submitting also needs a vendor and at least one priced item. */
export const submitRequestSchema = draftRequestSchema.extend({
  vendorId: z.string({ error: 'Choose a vendor.' }).min(1, 'Choose a vendor.'),
  lines: z
    .array(lineItemSchema)
    .transform((lines) => lines.filter((l) => l.description))
    .refine((lines) => lines.length > 0 && lines.every((l) => l.quantity > 0 && l.unitPrice > 0), {
      message: 'Each item needs a quantity and a price.',
    }),
})

export const newUserSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name.'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^\S+@\S+\.\S+$/, 'Enter a valid email.'),
  department: z.enum(DEPARTMENTS),
  roleId: z.string().min(1),
})

export const roleNameSchema = z.string().trim().min(1, 'Enter a role name.').max(30)

export const settingsSchema = z.object({
  approvalLimit: z.number().min(0, 'The limit cannot be negative.'),
  erpAdapter: z.literal('mock'),
  simulateErpFailure: z.boolean(),
})

/** First error message of a failed parse, for showing under a form. */
export const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? 'Check the form.'
