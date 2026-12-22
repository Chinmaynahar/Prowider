import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  for (const id of [1, 2, 3]) {
    await db.service.upsert({ where: { id }, update: {}, create: { id, name: `Service ${id}` } });
  }
  const quotaMonth = new Date().toISOString().slice(0, 7);
  for (let id = 1; id <= 8; id++) {
    await db.provider.upsert({ where: { id }, update: {}, create: { id, name: `Provider ${id}`, quotaMonth } });
    for (const serviceId of [id <= 4 ? 1 : 2, 3]) {
      const isMandatory = serviceId === 1 ? id === 1 : serviceId === 2 ? id === 5 : id === 1 || id === 4;
      await db.providerService.upsert({
        where: { providerId_serviceId: { providerId: id, serviceId } },
        update: {},
        create: { providerId: id, serviceId, isMandatory },
      });
    }
  }
}

main().finally(() => db.$disconnect());
