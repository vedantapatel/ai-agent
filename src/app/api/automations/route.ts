import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth";
import { appendAuditLog, getWorkspace, saveWorkspace } from "@/lib/store";
import { AutomationRuleRecord } from "@/lib/types";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const ws = getWorkspace(user.id);
  return NextResponse.json({ automations: ws.automations || [] });
}

const createSchema = z.object({
  name: z.string().trim().min(2).max(120),
  naturalInstruction: z.string().max(1000).optional(),
  triggerType: z.enum([
    "incoming_whatsapp",
    "new_customer",
    "new_lead",
    "customer_reply",
    "followup_due",
    "scheduled_time",
  ]),
  conditionKeyword: z.string().max(120).optional(),
  actionType: z.enum([
    "search_knowledge_base",
    "send_whatsapp_reply",
    "create_task",
    "update_lead_status",
    "notify_owner",
  ]),
});

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid automation rule" }, { status: 400 });
  }

  const ws = getWorkspace(user.id);
  if (!ws.automations) ws.automations = [];

  const rule: AutomationRuleRecord = {
    id: "auto-" + crypto.randomUUID().slice(0, 8),
    name: parsed.data.name,
    naturalInstruction: parsed.data.naturalInstruction,
    triggerType: parsed.data.triggerType,
    conditions: parsed.data.conditionKeyword
      ? { keyword: parsed.data.conditionKeyword }
      : {},
    actions: [{ type: parsed.data.actionType, params: {} }],
    enabled: false, // Requires explicit approval/enable
    version: 1,
    executions: [],
    createdAt: new Date().toISOString(),
  };

  ws.automations.unshift(rule);
  saveWorkspace(user.id, ws);
  appendAuditLog(user.id, {
    actorId: user.id,
    action: "automation_created",
    resourceType: "automation",
    resourceId: rule.id,
  });

  return NextResponse.json({ automation: rule }, { status: 201 });
}

const patchSchema = z.object({
  id: z.string().min(1),
  action: z.enum(["toggle", "run_test"]),
});

export async function PATCH(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid automation action" }, { status: 400 });
  }

  const ws = getWorkspace(user.id);
  const rule = (ws.automations || []).find((a) => a.id === parsed.data.id);
  if (!rule) return NextResponse.json({ error: "Automation not found" }, { status: 404 });

  if (parsed.data.action === "toggle") {
    rule.enabled = !rule.enabled;
    appendAuditLog(user.id, {
      actorId: user.id,
      action: rule.enabled ? "automation_enabled" : "automation_disabled",
      resourceType: "automation",
      resourceId: rule.id,
    });
  } else if (parsed.data.action === "run_test") {
    rule.executions.unshift({
      id: "exec-" + crypto.randomUUID().slice(0, 8),
      status: "success",
      executedAt: new Date().toISOString(),
    });
    rule.executions = rule.executions.slice(0, 20);
  }

  saveWorkspace(user.id, ws);
  return NextResponse.json({ automation: rule });
}

export async function DELETE(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Automation id required" }, { status: 400 });

  const ws = getWorkspace(user.id);
  ws.automations = (ws.automations || []).filter((a) => a.id !== id);
  saveWorkspace(user.id, ws);
  return NextResponse.json({ ok: true });
}
