// TODO: import once zod installed
// import { z } from "zod";
// export const updateProfileSchema = z.object({ name: z.string().min(1).optional() });

import { z } from "../stub-zod";
export const updateProfileSchema = z.object({ name: z.string().optional() });
