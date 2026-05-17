import { z } from "zod"

export const createSessionSchema = z.object({
  workspaceId: z.string().uuid(),
  project: z.string().max(100).optional(),
  language: z.string().max(50).optional(),
  durationSeconds: z.number().int().positive(),
  notes: z.string().max(500).optional(),
  startedAt: z.coerce.date(),
  endedAt: z.coerce.date(),
})

export const updateSessionSchema = createSessionSchema.partial().extend({
  id: z.string().uuid(),
})

export type CreateSessionInput = z.infer<typeof createSessionSchema>
