import { useState } from 'react'
import type { z } from 'zod'

interface FormError {
  /** Path of the field in the schema ("lines.0.quantity"), or null when it came from the API. */
  field: string | null
  error: unknown
}

/** The errors of a form: the ones found before sending it, and the one the API answers. */
export function useFormErrors() {
  const [errors, setErrors] = useState<FormError[]>([])
  return {
    errors: errors.map((e) => e.error),
    /** For aria-invalid, which also draws the field in red. */
    invalid: (field: string) => errors.some((e) => e.field === field) || undefined,
    /** Zod messages are translation keys. */
    showIssues: (e: z.ZodError) => setErrors(e.issues.map((i) => ({ field: i.path.join('.'), error: i.message }))),
    showError: (error: unknown) => setErrors([{ field: null, error }]),
    clear: () => setErrors([]),
  }
}
