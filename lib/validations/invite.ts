import { z } from "zod"

export const inviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(["co_owner", "developer"]),
})

export type InviteInput = z.infer<typeof inviteSchema>
