import { z } from "zod";
import { db } from "@/lib/db";

const schema = z.object({ providerId: z.number().int().min(1).max(8), amount: z.number().int().positive() });

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "providerId and amount are required" }, { status: 400 });
  const payment = await db.payment.create({ data: parsed.data });
  return Response.json({ paymentId: payment.id, status: payment.status }, { status: 201 });
}
