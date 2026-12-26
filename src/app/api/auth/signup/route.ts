import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createSessionCookie,
  getClientIp,
  verifyCsrfOrigin,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { createUser } from "@/lib/store";

const signupSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().email("Invalid email address").max(120),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(req);
  const rl = checkRateLimit(`auth:signup:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many signup attempts. Please wait a minute." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  try {
    const user = await createUser(
      parsed.data.name,
      parsed.data.email,
      parsed.data.password
    );
    await createSessionCookie(user.id, user.email);
    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not create account" },
      { status: 409 }
    );
  }
}
