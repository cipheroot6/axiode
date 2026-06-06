import { db } from "../lib/db/index";
import { users } from "../lib/db/schema";

async function main() {
  console.log("Deleting all users...");
  await db.delete(users);
  console.log("All users deleted successfully.");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
