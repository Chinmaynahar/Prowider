import { z } from "zod";
import { createLead } from "@/lib/allocation";
import { isAuthed } from "@/lib/auth";
import { isUniqueError } from "@/lib/db";
import { sendNotifications } from "@/lib/notify";

const schema = z.object({
  customerName: z.string().trim().min(2).max(100),
  mobileNumber: z.string().regex(/^\d{10}$/, "Mobile number must be 10 digits"),
  city: z.string().trim().min(2).max(100),
  serviceId: z.coerce.number().int().min(1).max(3),
  description: z.string().trim().min(5).max(1000),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return Response.json({ error: `${issue.path.join(".")}: ${issue.message}` }, { status: 400 });
  }
  try {
    const { logIds, ...result } = await createLead(parsed.data);
    const fail = new URL(req.url).searchParams.get("simulateNotificationFailure") === "true" && (await isAuthed());
    await sendNotifications(logIds, fail).catch(console.error);
    return Response.json(result, { status: 201 });
  } catch (e) {
    if (isUniqueError(e)) return Response.json({ error: "Duplicate enquiry for this service" }, { status: 409 });
    console.error(e);
    return Response.json({ error: "Could not save the enquiry. Try again." }, { status: 500 });
  }
}
