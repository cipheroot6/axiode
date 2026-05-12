import { z } from "zod"

export const inviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(["member", "viewer"]),
})

export type InviteInput = z.infer<typeof inviteSchema>
