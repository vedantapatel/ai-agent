import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth";
import { generateWithGemini } from "@/lib/gemini";
import { getWorkspace, saveWorkspace } from "@/lib/store";

const customBriefingSchema = z.object({
  action: z.enum(["create_custom", "regenerate"]),
  title: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().min(2).max(500).optional(),
  apps: z
    .array(
      z.enum([
        "gmail",
        "whatsapp",
        "slack",
        "outlook",
        "discord",
        "linkedin",
        "telegram",
      ])
    )
    .optional(),
  categories: z
    .array(z.enum(["Email", "Messages", "Mentions", "Tasks", "Follow-Ups"]))
    .optional(),
  scheduledTime: z.string().max(20).optional(),
  frequency: z.enum(["Daily", "Weekly", "Hourly"]).optional(),
  priority: z.enum(["High", "Medium", "Low"]).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const ws = getWorkspace(user.id);
  return NextResponse.json({
    briefings: ws.briefings,
    customBriefings: ws.customBriefings,
    integrations: ws.integrations,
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
  const parsed = customBriefingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid briefing payload" }, { status: 400 });
  }

  const ws = getWorkspace(user.id);

  if (parsed.data.action === "regenerate") {
    const current = ws.briefings[0];
    const aiRes = await generateWithGemini(
      "You are OmniSync.ai. Write a concise 2-sentence executive intelligence briefing summary.",
      current.items.map((i) => `${i.sender}: ${i.title} - ${i.snippet}`).join("\n")
    );
    const updated = {
      ...current,
      id: "brief-" + crypto.randomUUID().slice(0, 8),
      dateLabel: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      summary: aiRes.text || current.summary,
    };
    ws.briefings = [updated, ...ws.briefings.slice(0, 9)];
    saveWorkspace(user.id, ws);
    return NextResponse.json({ briefing: updated });
  }

  if (!parsed.data.title || !parsed.data.description) {
    return NextResponse.json(
      { error: "Title and description are required" },
      { status: 400 }
    );
  }

  const schedule = {
    id: "cb-" + crypto.randomUUID().slice(0, 8),
    title: parsed.data.title,
    description: parsed.data.description,
    apps: parsed.data.apps?.length ? parsed.data.apps : (["gmail"] as const),
    categories: parsed.data.categories?.length
      ? parsed.data.categories
      : (["Email", "Tasks"] as const),
    scheduledTime: parsed.data.scheduledTime || "09:00",
    frequency: parsed.data.frequency || "Daily",
    priority: parsed.data.priority || "Medium",
  };

  ws.customBriefings.unshift({
    ...schedule,
    apps: [...schedule.apps],
    categories: [...schedule.categories],
  });
  saveWorkspace(user.id, ws);
  return NextResponse.json({ customBriefings: ws.customBriefings }, { status: 201 });
}
