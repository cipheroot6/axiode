import { db } from "./lib/db/index";
import { getActivityHeatmap } from "./lib/db/queries/analytics";
import { codingSessions } from "./lib/db/schema";
import { eq, desc } from "drizzle-orm";

async function main() {
  const session = await db.select().from(codingSessions).orderBy(desc(codingSessions.startedAt)).limit(1);
  const userId = session[0].userId;
  const heatmap = await getActivityHeatmap(userId, 7, "UTC");
  console.log("Heatmap Data:", heatmap);
  console.log("Heatmap date type:", typeof heatmap[0]?.date);
  if (heatmap[0]) {
    console.log("Date constructor:", heatmap[0].date.constructor.name);
  }
  process.exit(0);
}
main();
