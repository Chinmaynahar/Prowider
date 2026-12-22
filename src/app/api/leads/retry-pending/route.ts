import { retryLead } from "@/lib/allocation";
import { isAuthed, unauthorized } from "@/lib/auth";
import { db } from "@/lib/db";
import { sendNotifications } from "@/lib/notify";

export async function POST() {
  if (!(await isAuthed())) return unauthorized();
  const leads = await db.lead.findMany({ where: { status: "PENDING_ALLOCATION" }, orderBy: { createdAt: "asc" } });
  let allocated = 0;
  for (const lead of leads) {
    const result = await retryLead(lead.id);
    if (result.logIds.length) {
      allocated++;
      await sendNotifications(result.logIds);
    }
  }
  return Response.json({ checked: leads.length, allocated });
}
