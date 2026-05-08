// TODO: import once zod installed
// import { z } from "zod";
// export const inviteSchema = z.object({ email: z.string().email(), role: z.enum(["member", "viewer"]) });

import { z } from "../stub-zod";
export const inviteSchema = z.object({ email: z.string(), role: z.string() });
