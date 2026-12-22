import { db, usedThisMonth } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const q = params.get("q")?.trim();
  const service = Number(params.get("service")) || undefined;
  const size = 5;
  const lead = {
    serviceId: service,
    OR: q
      ? [
          { customerName: { contains: q, mode: "insensitive" as const } },
          { mobileNumber: { contains: q } },
          { city: { contains: q, mode: "insensitive" as const } },
        ]
      : undefined,
  };
  const providers = await db.provider.findMany({
    orderBy: { id: "asc" },
    include: { services: { orderBy: { serviceId: "asc" } }, _count: { select: { assignments: true } } },
  });
  const data = await Promise.all(
    providers.map(async (p) => {
      const page = Math.max(1, Number(params.get(`p${p.id}`)) || 1);
      const where = { providerId: p.id, lead };
      const [rows, matches] = await Promise.all([
        db.leadAssignment.findMany({ where, include: { lead: true }, orderBy: { assignedAt: "desc" }, skip: (page - 1) * size, take: size }),
        db.leadAssignment.count({ where }),
      ]);
      return {
        id: p.id,
        name: p.name,
        isActive: p.isActive,
        services: p.services.map((s) => s.serviceId),
        quota: p.monthlyQuota,
        total: p._count.assignments,
        remaining: Math.max(0, p.monthlyQuota - usedThisMonth(p)),
        page,
        pages: Math.max(1, Math.ceil(matches / size)),
        leads: rows.map((r) => ({ ...r.lead, assignedAt: r.assignedAt })),
      };
    }),
  );
  return Response.json(data);
}
