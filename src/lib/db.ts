import { PrismaClient } from "@prisma/client";

const globalForDb = globalThis as unknown as { db?: PrismaClient };

export const db = globalForDb.db ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") globalForDb.db = db;

export const txOptions = { maxWait: 30000, timeout: 60000 };
export const currentMonth = () => new Date().toISOString().slice(0, 7);
export const usedThisMonth = (p: { quotaUsed: number; quotaMonth: string }) =>
  p.quotaMonth === currentMonth() ? p.quotaUsed : 0;
export const isUniqueError = (e: unknown) => (e as { code?: string })?.code === "P2002";
