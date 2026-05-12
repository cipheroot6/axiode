import { z } from "zod"

export const createSessionSchema = z.object({
  project: z.string().min(1),
  language: z.string().min(1),
  durationSeconds: z.number().positive(),
  notes: z.string().optional(),
})

export type CreateSessionInput = z.infer<typeof createSessionSchema>
