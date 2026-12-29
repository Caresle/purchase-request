import { z } from 'zod'

/** Size of the text columns in the database. */
const MAX_TEXT = 255

export const loginSchema = z.object({
  email: z.email('validation.email'),
  password: z.string().min(1, 'validation.password'),
})

/** Biggest int in SQL Server. */
const MAX_INT = 2_147_483_647

export const lineItemSchema = z.object({
  itemId: z.string().nullable(),
  description: z.string().trim().max(MAX_TEXT, 'validation.tooLong'),
  // Not .int(): it stops there, and the other problems of the form would not be shown
  quantity: z.number().refine((n) => Number.isInteger(n) && n >= 0 && n <= MAX_INT, 'validation.quantity'),
  unitPrice: z.number().min(0, 'validation.price').max(1e15, 'validation.price'),
})
type Line = z.infer<typeof lineItemSchema>

/** A row nobody filled in. It is ignored, not an error. */
const isBlank = (l: Line) => !l.description && !l.unitPrice

const linesSchema = z.array(lineItemSchema).superRefine((lines, ctx) =>
  lines.forEach((l, i) => {
    if (!isBlank(l) && !l.description) {
      ctx.addIssue({ code: 'custom', path: [i, 'description'], message: 'validation.itemName' })
    }
  }),
)
const withoutBlanks = (lines: Line[]) => lines.filter((l) => !isBlank(l))

/** Saving a draft only needs a title and a department. */
export const draftRequestSchema = z.object({
  title: z.string().trim().min(1, 'validation.title').max(MAX_TEXT, 'validation.tooLong'),
  departmentId: z.string('validation.department').min(1, 'validation.department'),
  vendorId: z.string().nullable(),
  neededBy: z.iso.date('validation.date').nullable(),
  justification: z.string().trim(),
  lines: linesSchema.transform(withoutBlanks),
})

/** Submitting also needs a vendor and at least one priced item. */
export const submitRequestSchema = draftRequestSchema.extend({
  vendorId: z.string({ error: 'validation.vendor' }).min(1, 'validation.vendor'),
  lines: linesSchema
    .superRefine((lines, ctx) => {
      if (lines.every(isBlank)) {
        ctx.addIssue({ code: 'custom', path: [0, 'description'], message: 'validation.items' })
      }
      lines.forEach((l, i) => {
        if (isBlank(l)) return
        for (const field of ['quantity', 'unitPrice'] as const) {
          if (l[field] === 0) ctx.addIssue({ code: 'custom', path: [i, field], message: 'validation.lines' })
        }
      })
    })
    .transform(withoutBlanks),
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
