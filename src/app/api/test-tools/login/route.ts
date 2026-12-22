import { cookies } from "next/headers";
import { safeEqual, sessionValue, unauthorized } from "@/lib/auth";

export async function POST(req: Request) {
  const { passcode } = await req.json().catch(() => ({ passcode: "" }));
  const expected = process.env.TEST_TOOLS_PASSCODE;
  if (!expected || !safeEqual(String(passcode), expected)) return unauthorized();
  (await cookies()).set("test_tools", sessionValue(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  return Response.json({ ok: true });
}
