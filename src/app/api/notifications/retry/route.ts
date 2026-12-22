import { isAuthed, unauthorized } from "@/lib/auth";
import { db } from "@/lib/db";
import { sendNotifications } from "@/lib/notify";

export async function POST() {
  if (!(await isAuthed())) return unauthorized();
  const logs = await db.notificationLog.findMany({
    where: { OR: [{ status: "FAILED" }, { status: "PENDING", updatedAt: { lt: new Date(Date.now() - 60000) } }] },
  });
  await sendNotifications(logs.map((l) => l.id), false, true);
  return Response.json({ retried: logs.length });
}
