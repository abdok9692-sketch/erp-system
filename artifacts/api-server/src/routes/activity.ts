import { db, activityLogTable } from "@workspace/db";

export async function logActivity(type: string, description: string) {
  try {
    await db.insert(activityLogTable).values({ type, description });
  } catch {
    // non-critical
  }
}
