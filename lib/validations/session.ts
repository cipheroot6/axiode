import { z } from "zod"

export const baseSessionSchema = z.object({
  workspaceId: z.string().uuid(),
  project: z.string().min(1, "Project is required").max(100),
  language: z.string().min(1, "Category is required").max(50),
  durationSeconds: z.number().int().positive().max(86400, "Duration cannot exceed 24 hours (86,400 seconds)"),
  notes: z.string().max(500).optional(),
  startedAt: z.coerce.date(),
  endedAt: z.coerce.date(),
})

export const createSessionSchema = baseSessionSchema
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

export const updateSessionSchema = baseSessionSchema.partial().extend({
  id: z.string().uuid(),
})

export type CreateSessionInput = z.infer<typeof createSessionSchema>
