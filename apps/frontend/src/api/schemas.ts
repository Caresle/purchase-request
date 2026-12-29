import { z } from 'zod'

/** Size of the text columns in the database. */
const MAX_TEXT = 255

export const loginSchema = z.object({
  email: z.email('validation.email'),
  password: z.string().min(1, 'validation.password'),
})

export const lineItemSchema = z.object({
  itemId: z.string().nullable(),
  description: z.string().trim(),
  quantity: z.number().min(0),
  unitPrice: z.number().min(0),
})

/** Saving a draft only needs a title and a department. */
export const draftRequestSchema = z.object({
  title: z.string().trim().min(1, 'validation.title'),
  departmentId: z.string('validation.department').min(1, 'validation.department'),
  vendorId: z.string().nullable(),
  neededBy: z.string().nullable(),
  justification: z.string().trim(),
  lines: z.array(lineItemSchema),
})

/** Submitting also needs a vendor and at least one priced item. */
export const submitRequestSchema = draftRequestSchema.extend({
  vendorId: z.string({ error: 'validation.vendor' }).min(1, 'validation.vendor'),
  lines: z
    .array(lineItemSchema)
    .transform((lines) => lines.filter((l) => l.description))
    .refine((lines) => lines.length > 0 && lines.every((l) => l.quantity > 0 && l.unitPrice > 0), {
      message: 'validation.lines',
    }),
})

export const newUserSchema = z.object({
  name: z.string().trim().min(1, 'validation.name').max(MAX_TEXT, 'validation.tooLong'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^\S+@\S+\.\S+$/, 'validation.email')
    .max(MAX_TEXT, 'validation.tooLong'),
  password: z.string().min(1, 'validation.password'),
  roleId: z.string().min(1, 'errors.roleRequired'),
})

export const roleNameSchema = z.string().trim().min(1, 'validation.roleName').max(30, 'validation.roleNameLong')

export const settingsSchema = z.object({
  approvalLimit: z.number().min(0, 'validation.limit'),
  erpAdapter: z.literal('mock'),
  simulateErpFailure: z.boolean(),
})

/** Messages above are translation keys. Returns the key of the first problem, for showing under a form. */
export const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? 'validation.form'
