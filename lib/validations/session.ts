// TODO: import once zod installed
// import { z } from "zod";
// export const createSessionSchema = z.object({ project: z.string().min(1), language: z.string().min(1), durationSeconds: z.number().positive(), notes: z.string().optional() });

import { z } from "../stub-zod";
export const createSessionSchema = z.object({ project: z.string(), language: z.string(), durationSeconds: z.number(), notes: z.string().optional() });
