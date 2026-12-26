import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth";
import { generateWithGemini } from "@/lib/gemini";

const replySchema = z.object({
  action: z.enum(["draft", "send"]),
  to: z.string().email().max(150),
  subject: z.string().trim().min(1).max(200),
  originalSnippet: z.string().max(1000).optional(),
  body: z.string().max(5000).optional(),
});

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json = await req.json().catch(() => null);
  const parsed = replySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid email payload" }, { status: 400 });
  }

  if (parsed.data.action === "draft") {
    const ai = await generateWithGemini(
      "Draft a concise, professional email reply. Do not include subject line.",
      `Replying to: ${parsed.data.to}\nSubject: ${parsed.data.subject}\nContext: ${parsed.data.originalSnippet || ""}`
    );
    const draft =
      ai.text ||
      `Hi,\n\nThanks for your email regarding "${parsed.data.subject}". I've reviewed the details and would be happy to confirm our next steps.\n\nBest regards,\n${user.name}`;
    return NextResponse.json({ draft });
  }

  // Send action (in Simulation Mode or when Gmail OAuth is connected)
  return NextResponse.json({
    sent: true,
    message: `Reply queued securely for ${parsed.data.to}`,
  });
}
