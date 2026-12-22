import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

export const sign = (value: string) =>
  createHmac("sha256", process.env.WEBHOOK_SECRET!).update(value).digest("hex");

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export const sessionValue = () => sign(`test-tools:${process.env.TEST_TOOLS_PASSCODE}`);

export async function isAuthed() {
  const value = (await cookies()).get("test_tools")?.value;
  return !!value && safeEqual(value, sessionValue());
}

export const unauthorized = () => Response.json({ error: "Unauthorized" }, { status: 401 });
