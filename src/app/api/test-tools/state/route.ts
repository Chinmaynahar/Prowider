import { isAuthed, unauthorized } from "@/lib/auth";
import { db, usedThisMonth } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAuthed())) return unauthorized();
  const [providers, pending, failedNotifications] = await Promise.all([
    db.provider.findMany({ orderBy: { id: "asc" } }),
    db.lead.findMany({ where: { status: "PENDING_ALLOCATION" }, orderBy: { createdAt: "asc" } }),
    db.notificationLog.count({ where: { status: "FAILED" } }),
  ]);
  return Response.json({
    providers: providers.map((p) => ({ ...p, used: usedThisMonth(p) })),
    pending,
    failedNotifications,
  });
}

export async function POST(req: Request) {
  if (!(await isAuthed())) return unauthorized();
  const { providerId } = await req.json();
  const p = await db.provider.findUniqueOrThrow({ where: { id: Number(providerId) } });
  await db.provider.update({ where: { id: p.id }, data: { isActive: !p.isActive } });
  return Response.json({ providerId: p.id, isActive: !p.isActive });
}
