import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth";
import { generateWithGemini } from "@/lib/gemini";
import { getWorkspace, saveWorkspace } from "@/lib/store";

const createAlertSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(2).max(500),
  priority: z.enum(["High", "Medium", "Low"]),
  source: z.enum([
    "gmail",
    "whatsapp",
    "slack",
    "outlook",
    "discord",
    "linkedin",
    "telegram",
  ]),
  triggerRule: z.string().trim().min(2).max(400),
});

const patchAlertSchema = z.object({
  id: z.string().min(1),
  action: z.enum(["resolve", "snooze", "generate_summary", "suggest_action", "draft_reply"]),
  guidance: z.string().max(300).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const ws = getWorkspace(user.id);
  return NextResponse.json({
    alerts: ws.alerts,
    suggestedAlerts: ws.suggestedAlerts,
  });
}

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = createAlertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid alert details" }, { status: 400 });
  }

  const ws = getWorkspace(user.id);
  const newAlert = {
    id: "alert-" + crypto.randomUUID().slice(0, 8),
    title: parsed.data.title,
    description: parsed.data.description,
    source: parsed.data.source,
    priority: parsed.data.priority,
    status: "Triggered" as const,
    createdAt: "just now",
    triggerRule: parsed.data.triggerRule,
  };

  ws.alerts.unshift(newAlert);
  saveWorkspace(user.id, ws);
  return NextResponse.json({ alert: newAlert, alerts: ws.alerts }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = patchAlertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid alert update" }, { status: 400 });
  }

  const ws = getWorkspace(user.id);
  const target = ws.alerts.find((a) => a.id === parsed.data.id);
  if (!target) {
    return NextResponse.json({ error: "Alert not found" }, { status: 404 });
  }

  if (parsed.data.action === "resolve") {
    target.status = "Resolved";
  } else if (parsed.data.action === "snooze") {
    target.status = "Snoozed";
  } else if (parsed.data.action === "generate_summary") {
    const ai = await generateWithGemini(
      "Summarize this security/workspace alert in 2 concise bullet points.",
      `${target.title}\n${target.description}`
    );
    target.aiSummary =
      ai.text ||
      `• ${target.title} detected via ${target.source.toUpperCase()}.\n• Requires ${target.priority.toLowerCase()} priority review based on rule: "${target.triggerRule}".`;
  } else if (parsed.data.action === "suggest_action") {
    const ai = await generateWithGemini(
      "Suggest one clear next action for this alert in 1 sentence.",
      `${target.title}\n${target.description}`
    );
    target.aiSuggestedAction =
      ai.text ||
      `Review "${target.title}" immediately in ${target.source.toUpperCase()} and confirm whether further action or escalation is needed.`;
  } else if (parsed.data.action === "draft_reply") {
    const ai = await generateWithGemini(
      "Draft a polite, concise reply addressing this alert.",
      `Alert: ${target.title}\nDetails: ${target.description}\nGuidance: ${parsed.data.guidance || "Acknowledge and confirm next steps"}`
    );
    const draft =
      ai.text ||
      `Hi,\n\nThank you for the notification regarding "${target.title}". ${
        parsed.data.guidance
          ? parsed.data.guidance
          : "I have reviewed this alert and am taking the appropriate next steps."
      }\n\nBest regards,\n${user.name}`;
    return NextResponse.json({ draft, alert: target });
  }

  saveWorkspace(user.id, ws);
  return NextResponse.json({ alert: target, alerts: ws.alerts });
}
