// TODO: import once zod installed
// import { z } from "zod";
// export const createWorkspaceSchema = z.object({ name: z.string().min(1), slug: z.string().min(1) });
// export const updateWorkspaceSchema = z.object({ name: z.string().min(1).optional() });

import { z } from "../stub-zod";
export const createWorkspaceSchema = z.object({ name: z.string(), slug: z.string() });
export const updateWorkspaceSchema = z.object({ name: z.string().optional() });
