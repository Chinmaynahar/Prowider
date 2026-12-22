import { randomUUID } from "crypto";
import { isAuthed, sign, unauthorized } from "@/lib/auth";
import { db } from "@/lib/db";
import { POST as webhook } from "../../webhook/payment-success/route";

export async function POST(req: Request) {
  if (!(await isAuthed())) return unauthorized();
  const { type, providerId, last } = await req.json();
  let event = last;
  if (type !== "duplicate") {
    const payment = await db.payment.create({ data: { providerId: Number(providerId), amount: 499 } });
    event = { eventId: randomUUID(), paymentId: payment.id, status: type === "failed" ? "FAILED" : "SUCCESS" };
  }
  if (!event) return Response.json({ error: "Send a successful or failed webhook first" }, { status: 400 });
  const raw = JSON.stringify(event);
  const res = await webhook(
    new Request(req.url, {
      method: "POST",
      body: raw,
      headers: { "x-webhook-signature": type === "invalid" ? "bad-signature" : sign(raw) },
    }),
  );
  return Response.json({ httpStatus: res.status, response: await res.json(), event });
}
