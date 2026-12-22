import { z } from "zod";
import { safeEqual, sign } from "@/lib/auth";
import { currentMonth, db, isUniqueError, txOptions } from "@/lib/db";

const schema = z.object({ eventId: z.string().min(1), paymentId: z.string().min(1), status: z.enum(["SUCCESS", "FAILED"]) });

export async function POST(req: Request) {
  const raw = await req.text();
  if (!safeEqual(req.headers.get("x-webhook-signature") ?? "", sign(raw))) {
    console.warn("Rejected webhook: invalid signature");
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Invalid payload" }, { status: 400 });
  const { eventId, paymentId, status } = parsed.data;
  const payment = await db.payment.findUnique({ where: { id: paymentId } });
  if (!payment) return Response.json({ error: "Unknown payment" }, { status: 404 });

  try {
    const message = await db.$transaction(async (tx) => {
      const event = await tx.paymentEvent.create({ data: { eventId, paymentId, eventType: status, payload: parsed.data } });
      const changed = await tx.payment.updateMany({ where: { id: paymentId, status: "PENDING" }, data: { status } });
      if (!changed.count) {
        await tx.paymentEvent.update({ where: { id: event.id }, data: { status: "IGNORED" } });
        return "Payment already settled, event ignored";
      }
      if (status === "FAILED") return "Payment marked as failed";
      await tx.provider.update({
        where: { id: payment.providerId },
        data: { subscriptionStatus: "ACTIVE", quotaUsed: 0, quotaMonth: currentMonth() },
      });
      return "Subscription activated and quota reset";
    }, txOptions);
    return Response.json({ message });
  } catch (e) {
    if (isUniqueError(e)) return Response.json({ message: "Duplicate event ignored" });
    throw e;
  }
}
