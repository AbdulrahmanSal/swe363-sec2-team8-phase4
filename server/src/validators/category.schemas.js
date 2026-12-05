/** Request bodies for /api/admin/categories (S19 directory settings, ADM03). Messages match the Phase 4 form. */
import { z } from 'zod'

export const categorySchema = z.object({
  name: z
    .string({ error: 'Category name is required.' })
    .trim()
    .min(1, { error: 'Category name is required.' })
    .max(50, { error: 'Keep the category name under 50 characters.' }),
})
