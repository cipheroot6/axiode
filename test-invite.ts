import { db } from "./lib/db/index";
import { workspaces } from "./lib/db/schema";
import { eq } from "drizzle-orm";
import crypto from "crypto";

async function main() {
  const slug = "arch-users";
  const token = "0496fab0cd16d2a9df4da8e05ee05c7d";

  const [workspace] = await db
    .select({
      id: workspaces.id,
      name: workspaces.name,
      slug: workspaces.slug,
      inviteToken: workspaces.inviteToken,
    })
    .from(workspaces)
    .where(eq(workspaces.slug, slug))
    .limit(1)

  if (!workspace) {
    console.log("Workspace not found");
    process.exit(0);
  }

  console.log("Found workspace:", workspace.slug);

  if (!workspace.inviteToken) {
    console.log("No invite token on workspace!");
    process.exit(0);
  }

  const bufA = Buffer.from(workspace.inviteToken, "utf-8");
  const bufB = Buffer.from(token, "utf-8");
  
  console.log("bufA length:", bufA.length);
  console.log("bufB length:", bufB.length);

  if (bufA.length === bufB.length) {
    console.log("Tokens match?", crypto.timingSafeEqual(bufA, bufB));
  } else {
    console.log("Tokens length mismatch!");
  }
}

main().catch(console.error);
