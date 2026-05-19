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
.refine((data) => data.endedAt >= data.startedAt, {
  message: "endedAt must be greater than or equal to startedAt",
  path: ["endedAt"],
})
.refine(
  (data) => {
    const diff = Math.floor((data.endedAt.getTime() - data.startedAt.getTime()) / 1000)
    return Math.abs(diff - data.durationSeconds) <= 5
  },
  {
    message: "durationSeconds must match the actual difference between startedAt and endedAt (max 5s tolerance)",
    path: ["durationSeconds"],
  }
)

export const updateSessionSchema = createSessionSchema.partial().extend({
  id: z.string().uuid(),
})

export type CreateSessionInput = z.infer<typeof createSessionSchema>
