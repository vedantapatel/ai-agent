import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSessionCookie, verifyCsrfOrigin } from "@/lib/auth";
import { getDemoUser, getMainUser } from "@/lib/store";

const switchSchema = z.object({
  target: z.enum(["main", "demo"]),
});

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = switchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid account target" }, { status: 400 });
  }

  const user =
    parsed.data.target === "demo" ? await getDemoUser() : await getMainUser();
  await createSessionCookie(user.id, user.email);

  return NextResponse.json({ user });
}
