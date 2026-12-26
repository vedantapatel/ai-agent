import { formatInTimeZone } from "date-fns-tz";
import { appendAuditLog, getWorkspace, saveWorkspace } from "./store";
import { isSupabaseAdminConfigured, supabaseAdminFetch } from "./supabase-server";
import { send_whatsapp_message } from "./whatsapp";

export async function enqueueCampaignJob({
  organizationId,
  campaignId,
  nextRunAt,
}: {
  organizationId: string;
  campaignId: string;
  nextRunAt?: string;
}) {
  if (!isSupabaseAdminConfigured()) return;
  await supabaseAdminFetch("campaign_jobs", {
    method: "POST",
    body: JSON.stringify({
      organization_id: organizationId,
      campaign_id: campaignId,
      status: "pending",
      attempts: 0,
      next_run_at: nextRunAt || new Date().toISOString(),
    }),
  });
}

export function isWithinScheduleWindow(
  timezone = "Asia/Kolkata",
  startTime = "09:00",
  endTime = "20:00"
): boolean {
  const currentHHmm = formatInTimeZone(new Date(), timezone, "HH:mm");
  return currentHHmm >= startTime && currentHHmm <= endTime;
}

export async function processCampaignBatch(
  organizationId: string,
  campaignId: string,
  dailyLimit = 250
): Promise<{
  ok: boolean;
  sent: number;
  failed: number;
  skipped: number;
  status: string;
}> {
  const ws = getWorkspace(organizationId);
  const campaign = (ws.campaigns || []).find((c) => c.id === campaignId);
  if (!campaign) {
    return { ok: false, sent: 0, failed: 0, skipped: 0, status: "not_found" };
  }

  if (campaign.status === "Paused" || campaign.status === "Completed") {
    return { ok: true, sent: 0, failed: 0, skipped: 0, status: campaign.status };
  }

  if (!isWithinScheduleWindow("Asia/Kolkata", "09:00", "21:00")) {
    return { ok: true, sent: 0, failed: 0, skipped: 0, status: "outside_window" };
  }

  campaign.status = "Running";
  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const r of campaign.recipients) {
    if (sent >= dailyLimit) break;
    if (r.status !== "pending") continue;

    const customer = (ws.customers || []).find((c) => c.id === r.customerId);
    if (!customer || !customer.marketingConsent || customer.leadStatus === "Opted Out") {
      r.status = "failed";
      r.errorMessage = "Excluded: missing marketing consent or opted out.";
      skipped++;
      continue;
    }

    const idempotencyKey = `${campaign.id}:${r.phone}`;
    if (isSupabaseAdminConfigured()) {
      const { data: existing } = await supabaseAdminFetch<Array<{ id: string }>>(
        `campaign_messages?idempotency_key=eq.${encodeURIComponent(idempotencyKey)}&limit=1`
      );
      if (existing && existing.length > 0) {
        skipped++;
        continue;
      }
    }

    const res = await send_whatsapp_message({
      userId: organizationId,
      phoneNumber: r.phone,
      message: r.renderedPreview || campaign.name,
      customerId: r.customerId,
      templateName: campaign.templateName,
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
      if (res.status === "not_configured" || res.status === "auth_error") {
        campaign.status = "Paused";
        break;
      }
    }

    if (isSupabaseAdminConfigured()) {
      await supabaseAdminFetch("campaign_messages", {
        method: "POST",
        body: JSON.stringify({
          organization_id: organizationId,
          campaign_id: campaign.id,
          phone_number: r.phone,
          meta_message_id: res.metaMessageId || null,
          idempotency_key: idempotencyKey,
          status: res.ok ? "sent" : "failed",
          error_message: res.error || null,
          sent_at: res.ok ? new Date().toISOString() : null,
        }),
      });
    }
  }

  const remaining = campaign.recipients.filter((r) => r.status === "pending").length;
  if (remaining === 0 && campaign.status !== "Paused") {
    campaign.status = "Completed";
  }

  saveWorkspace(organizationId, ws);
  appendAuditLog(organizationId, {
    actorId: organizationId,
    action: "campaign_worker_batch",
    resourceType: "campaign",
    resourceId: campaign.id,
    metadata: { sent, failed, skipped, status: campaign.status },
  });

  return { ok: true, sent, failed, skipped, status: campaign.status };
}
