import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth";
import { appendAuditLog, getWorkspace, saveWorkspace } from "@/lib/store";
import { CampaignRecord } from "@/lib/types";
import {
  personalizeTemplateVariables,
  renderTemplatePreview,
  send_whatsapp_message,
} from "@/lib/whatsapp";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ws = getWorkspace(user.id);
  const allCustomers = ws.customers || [];
  const eligibleCount = allCustomers.filter(
    (c) => c.marketingConsent && c.leadStatus !== "Opted Out"
  ).length;

  return NextResponse.json({
    campaigns: ws.campaigns || [],
    templates: ws.whatsappTemplates || [],
    eligibleCount,
    totalCustomers: allCustomers.length,
  });
}

const createSchema = z.object({
  name: z.string().trim().min(2).max(150),
  instruction: z.string().trim().min(3).max(1000),
  templateName: z.string().trim().min(1).max(100).optional(),
  filterInterest: z.string().max(100).optional(),
  scheduledAt: z.string().optional(),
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
    return NextResponse.json({ error: "Invalid campaign payload" }, { status: 400 });
  }

  const ws = getWorkspace(user.id);
  const interest = parsed.data.filterInterest?.toLowerCase() || "";

  // Enforce marketing consent & exclude Opted Out
  const eligible = (ws.customers || []).filter((c) => {
    if (!c.marketingConsent || c.leadStatus === "Opted Out") return false;
    if (interest) {
      const hay = (c.productInterests.join(" ") + " " + c.tags.join(" ")).toLowerCase();
      if (!hay.includes(interest)) return false;
    }
    return true;
  });

  const requestedTplName = parsed.data.templateName || "hello_world";
  const matchedTpl = (ws.whatsappTemplates || []).find(
    (t) => t.name === requestedTplName
  );

  const templateBody =
    matchedTpl?.bodyText ||
    "Hello! This is an official message from Umiya Airconditioner.";
  const templateLanguage = matchedTpl?.language || "en_US";
  const templateCategory = matchedTpl?.category || "UTILITY";

  const recipientsWithPersonalization = [];
  for (const c of eligible) {
    const variables = matchedTpl
      ? await personalizeTemplateVariables({
          template: matchedTpl,
          customer: c,
          campaignInstruction: parsed.data.instruction,
        })
      : [];
    const renderedPreview = matchedTpl
      ? renderTemplatePreview(matchedTpl.bodyText, variables)
      : templateBody;
    recipientsWithPersonalization.push({
      customerId: c.id,
      name: c.name,
      phone: c.phone,
      variables,
      renderedPreview,
      status: "pending" as const,
    });
  }

  const campaign: CampaignRecord = {
    id: "cmp-" + crypto.randomUUID().slice(0, 8),
    name: parsed.data.name,
    instruction: parsed.data.instruction,
    templateName: requestedTplName,
    templateLanguage,
    templateCategory,
    templateBody,
    messagePreview:
      recipientsWithPersonalization[0]?.renderedPreview || templateBody,
    status: "Awaiting Approval",
    recipients: recipientsWithPersonalization,
    scheduledAt: parsed.data.scheduledAt || undefined,
    createdAt: new Date().toISOString(),
  };

  if (!ws.campaigns) ws.campaigns = [];
  ws.campaigns.unshift(campaign);
  saveWorkspace(user.id, ws);
  appendAuditLog(user.id, {
    actorId: user.id,
    action: "campaign_draft_created",
    resourceType: "campaign",
    resourceId: campaign.id,
    metadata: {
      templateName: campaign.templateName,
      eligibleCount: campaign.recipients.length,
    },
  });

  return NextResponse.json({ campaign }, { status: 201 });
}

const patchSchema = z.object({
  id: z.string().min(1),
  action: z.enum(["approve_and_send", "pause", "resume", "cancel"]),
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
    return NextResponse.json({ error: "Invalid campaign action" }, { status: 400 });
  }

  const ws = getWorkspace(user.id);
  const cmp = (ws.campaigns || []).find((c) => c.id === parsed.data.id);
  if (!cmp) return NextResponse.json({ error: "Campaign not found" }, { status: 404 });

  if (parsed.data.action === "pause") {
    cmp.status = "Paused";
    saveWorkspace(user.id, ws);
    return NextResponse.json({ campaign: cmp });
  }
  if (parsed.data.action === "resume") {
    cmp.status = "Running";
    saveWorkspace(user.id, ws);
    return NextResponse.json({ campaign: cmp });
  }
  if (parsed.data.action === "cancel") {
    cmp.status = "Cancelled";
    saveWorkspace(user.id, ws);
    return NextResponse.json({ campaign: cmp });
  }

  if (cmp.recipients.length === 0) {
    return NextResponse.json(
      { error: "No marketing-consented recipients eligible for this campaign." },
      { status: 400 }
    );
  }

  cmp.status = "Running";
  let sent = 0;
  let failed = 0;

  for (const r of cmp.recipients) {
    if (r.status === "sent") continue;
    const res = await send_whatsapp_message({
      userId: user.id,
      phoneNumber: r.phone,
      message: r.renderedPreview || cmp.messagePreview,
      customerId: r.customerId,
      templateName: cmp.templateName,
      templateLanguage: cmp.templateLanguage,
      templateVariables: r.variables,
      approved: true,
    });
    if (res.ok) {
      r.status = "sent";
      r.metaMessageId = res.metaMessageId;
      sent++;
    } else {
      r.status = "failed";
      r.errorMessage = res.error;
      failed++;
    }
  }

  cmp.status = failed > 0 && sent === 0 ? "Failed" : "Completed";
  saveWorkspace(user.id, ws);
  appendAuditLog(user.id, {
    actorId: user.id,
    action: "campaign_approved_and_dispatched",
    resourceType: "campaign",
    resourceId: cmp.id,
    metadata: { sent, failed },
  });

  return NextResponse.json({ campaign: cmp });
}
