import { Prisma } from "@prisma/client";
import { currentMonth, db, txOptions, usedThisMonth } from "./db";

export type LeadInput = {
  customerName: string;
  mobileNumber: string;
  city: string;
  serviceId: number;
  description: string;
};

async function allocate(tx: Prisma.TransactionClient, leadId: string) {
  await tx.$queryRaw`SELECT id FROM "Lead" WHERE id = ${leadId} FOR UPDATE`;
  const lead = await tx.lead.findUniqueOrThrow({ where: { id: leadId } });
  if (lead.status !== "PENDING_ALLOCATION") return { status: lead.status, reason: null, logIds: [] as string[] };

  await tx.$queryRaw`SELECT p.id FROM "Provider" p JOIN "ProviderService" ps ON p.id = ps."providerId" WHERE ps."serviceId" = ${lead.serviceId} ORDER BY p.id FOR UPDATE OF p`;
  const links = await tx.providerService.findMany({
    where: { serviceId: lead.serviceId },
    include: { provider: true },
    orderBy: { providerId: "asc" },
  });

  const eligible = (l: (typeof links)[number]) =>
    l.provider.isActive && usedThisMonth(l.provider) < l.provider.monthlyQuota;

  const pending = async (reason: string) => {
    await tx.lead.update({ where: { id: leadId }, data: { pendingReason: reason } });
    return { status: "PENDING_ALLOCATION", reason, logIds: [] as string[] };
  };

  const mandatory = links.filter((l) => l.isMandatory);
  const blocked = mandatory.find((l) => !eligible(l));
  if (blocked) return pending(`Mandatory ${blocked.provider.name} is inactive or out of quota`);

  const needed = 3 - mandatory.length;
  const rotating = links
    .filter((l) => !l.isMandatory && eligible(l))
    .sort((a, b) => (a.lastAssignedAt?.getTime() ?? 0) - (b.lastAssignedAt?.getTime() ?? 0) || a.providerId - b.providerId)
    .slice(0, needed);
  if (rotating.length < needed) return pending("Not enough eligible rotating providers");

    const ids = [...mandatory, ...rotating].map((l) => l.providerId);
  const assignments = await tx.leadAssignment.createManyAndReturn({
    data: ids.map((providerId) => ({ leadId, providerId })),
  });
  const logs = await tx.notificationLog.createManyAndReturn({
    data: assignments.map((a) => ({ leadAssignmentId: a.id })),
  });

  const month = currentMonth();
  await tx.provider.updateMany({
    where: { id: { in: ids }, quotaMonth: month },
    data: { quotaUsed: { increment: 1 } },
  });
  await tx.provider.updateMany({
    where: { id: { in: ids }, quotaMonth: { not: month } },
    data: { quotaUsed: 1, quotaMonth: month },
  });
  await tx.providerService.updateMany({
    where: { serviceId: lead.serviceId, providerId: { in: rotating.map((l) => l.providerId) } },
    data: { lastAssignedAt: new Date() },
  });
  await tx.lead.update({ where: { id: leadId }, data: { status: "ALLOCATED", pendingReason: null } });
  return { status: "ALLOCATED", reason: null, logIds: logs.map((l) => l.id) };
}

export const createLead = (input: LeadInput) =>
  db.$transaction(async (tx) => {
    const lead = await tx.lead.create({ data: input });
    return { leadId: lead.id, ...(await allocate(tx, lead.id)) };
  }, txOptions);

export const retryLead = (leadId: string) => db.$transaction((tx) => allocate(tx, leadId), txOptions);
