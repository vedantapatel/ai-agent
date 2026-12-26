import crypto from "crypto";
import { env } from "./env";
import { appendAuditLog, getWorkspace, saveWorkspace } from "./store";
import { isSupabaseAdminConfigured, supabaseAdminFetch } from "./supabase-server";
import { CustomerRecord, WhatsAppTemplateComponent, WhatsAppTemplateRecord } from "./types";

export interface WhatsAppEnvStatus {
  configured: boolean;
  missing: string[];
  graphApiVersion: string;
}

export function getWhatsAppEnvStatus(): WhatsAppEnvStatus {
  const missing: string[] = [];
  if (!env.whatsappAccessToken) missing.push("WHATSAPP_ACCESS_TOKEN");
  if (!env.whatsappPhoneNumberId) missing.push("WHATSAPP_PHONE_NUMBER_ID");
  if (!env.whatsappBusinessAccountId) missing.push("WHATSAPP_BUSINESS_ACCOUNT_ID");
  if (!env.metaAppSecret) missing.push("META_APP_SECRET");
  if (!env.metaGraphApiVersion) missing.push("META_GRAPH_API_VERSION");

  return {
    configured: missing.length === 0,
    missing,
    graphApiVersion: env.metaGraphApiVersion || "v22.0",
  };
}

export interface WhatsAppConnectionResult {
  connected: boolean;
  verifiedName?: string;
  displayPhoneNumber?: string;
  qualityRating?: string;
  missing?: string[];
  error?: string;
}

/**
 * Performs a real Meta Graph API check against the configured Phone Number ID.
 * Never marks WhatsApp as connected just because environment variables exist.
 */
export async function verifyWhatsAppConnection(): Promise<WhatsAppConnectionResult> {
  const status = getWhatsAppEnvStatus();
  if (!status.configured) {
    return {
      connected: false,
      missing: status.missing,
      error: `Missing required environment variables: ${status.missing.join(", ")}`,
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const url = `https://graph.facebook.com/${encodeURIComponent(
      status.graphApiVersion
    )}/${encodeURIComponent(
      env.whatsappPhoneNumberId
    )}?fields=verified_name,display_phone_number,quality_rating`;

    const res = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${env.whatsappAccessToken}`,
      },
      signal: controller.signal,
      cache: "no-store",
    });

    const data = (await res.json().catch(() => null)) as {
      verified_name?: string;
      display_phone_number?: string;
      quality_rating?: string;
      error?: { message?: string; code?: number };
    } | null;

    if (!res.ok) {
      return {
        connected: false,
        error:
          data?.error?.message ||
          `Meta Graph API returned HTTP ${res.status}`,
      };
    }

    return {
      connected: true,
      verifiedName: data?.verified_name,
      displayPhoneNumber: data?.display_phone_number,
      qualityRating: data?.quality_rating,
    };
  } catch (err) {
    return {
      connected: false,
      error:
        err instanceof Error && err.name === "AbortError"
          ? "Meta Graph API connection check timed out."
          : err instanceof Error
          ? err.message
          : "Network error contacting Meta Graph API.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export function normalizeWhatsAppPhone(raw: string): string | null {
  const digits = raw.replace(/[^\d]/g, "");
  if (digits.length < 10 || digits.length > 15) return null;
  return digits;
}

export interface WhatsAppApprovalItem {
  id: string;
  userId: string;
  phoneNumber: string;
  customerId?: string;
  customerName?: string;
  messageBody: string;
  templateName?: string;
  requiresTemplate: boolean;
  within24hWindow: boolean;
  marketingConsent: boolean;
  optedOut: boolean;
  status: "pending" | "approved" | "rejected" | "sent" | "failed";
  metaMessageId?: string;
  errorMessage?: string;
  createdAt: string;
}

function findCustomerForPhone(
  customers: CustomerRecord[],
  digitsPhone: string,
  customerId?: string
): CustomerRecord | undefined {
  if (customerId) {
    const byId = customers.find((c) => c.id === customerId);
    if (byId) return byId;
  }
  return customers.find(
    (c) => c.phone.replace(/[^\d]/g, "") === digitsPhone
  );
}

function isWithin24Hours(isoTimestamp?: string): boolean {
  if (!isoTimestamp) return false;
  const ts = Date.parse(isoTimestamp);
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts < 24 * 60 * 60 * 1000;
}

function getLastInboundTimestamp(
  ws: ReturnType<typeof getWorkspace>,
  digits: string,
  customer?: CustomerRecord
): string | undefined {
  const inboundMsg = (ws.whatsappMessages || []).find(
    (m) =>
      m.direction === "inbound" &&
      m.phoneNumber.replace(/[^\d]/g, "") === digits
  );
  if (inboundMsg?.createdAt) return inboundMsg.createdAt;
  return customer?.lastConversationAt;
}

export function extractTemplateVariableCount(bodyText: string): number {
  const matches = bodyText.match(/\{\{(\d+)\}\}/g);
  if (!matches) return 0;
  let max = 0;
  for (const m of matches) {
    const n = Number(m.replace(/[^\d]/g, ""));
    if (n > max) max = n;
  }
  return max;
}

export function renderTemplatePreview(
  bodyText: string,
  variables: string[]
): string {
  if (!bodyText) return "";
  return bodyText.replace(/\{\{(\d+)\}\}/g, (_, idxStr) => {
    const idx = Number(idxStr) - 1;
    return variables[idx] !== undefined && variables[idx] !== ""
      ? variables[idx]
      : `{{${idxStr}}}`;
  });
}

export async function fetchAndSyncApprovedTemplates(userId: string): Promise<{
  ok: boolean;
  templates: WhatsAppTemplateRecord[];
  error?: string;
  missing?: string[];
}> {
  const envStatus = getWhatsAppEnvStatus();
  if (!envStatus.configured) {
    return {
      ok: false,
      templates: getWorkspace(userId).whatsappTemplates || [],
      missing: envStatus.missing,
      error: `Missing required WhatsApp env vars: ${envStatus.missing.join(", ")}`,
    };
  }

  const url = `https://graph.facebook.com/${encodeURIComponent(
    envStatus.graphApiVersion
  )}/${encodeURIComponent(
    env.whatsappBusinessAccountId
  )}/message_templates?fields=id,name,status,category,language,components&limit=100`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: { Authorization: `Bearer ${env.whatsappAccessToken}` },
      signal: controller.signal,
      cache: "no-store",
    });

    const data = (await res.json().catch(() => null)) as {
      data?: Array<{
        id: string;
        name: string;
        status: string;
        category: string;
        language: string;
        components?: WhatsAppTemplateComponent[];
      }>;
      error?: { message?: string };
    } | null;

    if (!res.ok || !Array.isArray(data?.data)) {
      return {
        ok: false,
        templates: getWorkspace(userId).whatsappTemplates || [],
        error:
          data?.error?.message || `Meta Templates API failed (HTTP ${res.status})`,
      };
    }

    const now = new Date().toISOString();
    const approved: WhatsAppTemplateRecord[] = data.data
      .filter((t) => t.status === "APPROVED")
      .map((t) => {
        const comps = t.components || [];
        const bodyComp = comps.find((c) => c.type === "BODY");
        const bodyText = bodyComp?.text || "";
        return {
          id: `tpl-${t.id}`,
          metaTemplateId: t.id,
          name: t.name,
          category: t.category,
          language: t.language,
          status: t.status,
          bodyText,
          variableCount: extractTemplateVariableCount(bodyText),
          components: comps,
          syncedAt: now,
        };
      });

    const ws = getWorkspace(userId);
    ws.whatsappTemplates = approved;
    saveWorkspace(userId, ws);

    return { ok: true, templates: approved };
  } catch (err) {
    return {
      ok: false,
      templates: getWorkspace(userId).whatsappTemplates || [],
      error:
        err instanceof Error && err.name === "AbortError"
          ? "Meta Templates API timed out."
          : err instanceof Error
          ? err.message
          : "Network error fetching Meta templates.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function personalizeTemplateVariables({
  template,
  customer,
  campaignInstruction,
}: {
  template: WhatsAppTemplateRecord;
  customer: CustomerRecord;
  campaignInstruction: string;
}): Promise<string[]> {
  if (template.variableCount <= 0) return [];

  // Fallback deterministic personalization using CRM fields
  const fallbackVars = () => {
    const vars: string[] = [];
    for (let i = 0; i < template.variableCount; i++) {
      if (i === 0) vars.push(customer.name || "Customer");
      else if (i === 1)
        vars.push(
          customer.productInterests[0] ||
            customer.serviceRequirements ||
            "AC Servicing"
        );
      else if (i === 2) vars.push(customer.location || "your area");
      else vars.push(customer.preferredLanguage || "Hinglish");
    }
    return vars;
  };

  if (!env.geminiApiKey) return fallbackVars();

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      env.geminiModel
    )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

    const prompt = [
      `Template Body: "${template.bodyText}"`,
      `Required variable count: ${template.variableCount} (for {{1}}..{{${template.variableCount}}})`,
      `Campaign Purpose: "${campaignInstruction}"`,
      `Customer CRM: name="${customer.name}", interests="${customer.productInterests.join(
        ", "
      )}", location="${customer.location || ""}", language="${
        customer.preferredLanguage
      }"`,
      `Return ONLY a valid JSON array of ${template.variableCount} short strings for the template placeholders. Do not modify the template body.`,
    ].join("\n");

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) return fallbackVars();
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length === template.variableCount) {
      return parsed.map((v) => String(v).slice(0, 120));
    }
    return fallbackVars();
  } catch {
    return fallbackVars();
  }
}

export async function prepareWhatsAppApproval({
  userId,
  phoneNumber,
  message,
  customerId,
  templateName,
}: {
  userId: string;
  phoneNumber: string;
  message: string;
  customerId?: string;
  templateName?: string;
}): Promise<
  | { ok: true; approval: WhatsAppApprovalItem }
  | { ok: false; error: string; missing?: string[] }
> {
  const envStatus = getWhatsAppEnvStatus();
  if (!envStatus.configured) {
    return {
      ok: false,
      missing: envStatus.missing,
      error: `WhatsApp Cloud API is not fully configured. Missing: ${envStatus.missing.join(
        ", "
      )}`,
    };
  }

  const digits = normalizeWhatsAppPhone(phoneNumber);
  if (!digits) {
    return {
      ok: false,
      error:
        "Invalid WhatsApp phone number. Provide 10–15 digits including country code (e.g., 919876543210).",
    };
  }

  const ws = getWorkspace(userId);
  const customer = findCustomerForPhone(ws.customers || [], digits, customerId);

  if (customer?.leadStatus === "Opted Out") {
    return {
      ok: false,
      error: `Blocked: ${customer.name} (${digits}) has Opted Out of WhatsApp messages.`,
    };
  }

  const within24h = isWithin24Hours(
    getLastInboundTimestamp(ws, digits, customer)
  );
  const requiresTemplate = !within24h;

  const approval: WhatsAppApprovalItem = {
    id: "wa-apr-" + crypto.randomUUID().slice(0, 8),
    userId,
    phoneNumber: digits,
    customerId: customer?.id || customerId,
    customerName: customer?.name || "New / Unregistered Recipient",
    messageBody: message,
    templateName: templateName || (requiresTemplate ? "hello_world" : undefined),
    requiresTemplate,
    within24hWindow: within24h,
    marketingConsent: Boolean(customer?.marketingConsent),
    optedOut: false,
    status: "pending",
    createdAt: new Date().toISOString(),
  };

  if (!ws.whatsappApprovals) ws.whatsappApprovals = [];
  ws.whatsappApprovals.unshift(approval);
  saveWorkspace(userId, ws);

  if (isSupabaseAdminConfigured()) {
    await supabaseAdminFetch("whatsapp_pending_approvals", {
      method: "POST",
      body: JSON.stringify({
        user_id: userId,
        phone_number: approval.phoneNumber,
        customer_id: approval.customerId || null,
        customer_name: approval.customerName || null,
        message_body: approval.messageBody,
        template_name: approval.templateName || null,
        requires_template: approval.requiresTemplate,
        within_24h_window: approval.within24hWindow,
        marketing_consent: approval.marketingConsent,
        status: "pending",
      }),
    });
  }

  return { ok: true, approval };
}

export async function send_whatsapp_message({
  userId,
  phoneNumber,
  message,
  customerId,
  templateName,
  templateLanguage,
  templateVariables,
  approved = false,
  approvalId,
}: {
  userId: string;
  phoneNumber: string;
  message: string;
  customerId?: string;
  templateName?: string;
  templateLanguage?: string;
  templateVariables?: string[];
  approved?: boolean;
  approvalId?: string;
}): Promise<{
  ok: boolean;
  status: string;
  metaMessageId?: string;
  approvalRequired?: boolean;
  approval?: WhatsAppApprovalItem;
  error?: string;
  missing?: string[];
}> {
  const envStatus = getWhatsAppEnvStatus();
  if (!envStatus.configured) {
    return {
      ok: false,
      status: "not_configured",
      missing: envStatus.missing,
      error: `WhatsApp Cloud API is not configured. Missing in .env: ${envStatus.missing.join(
        ", "
      )}`,
    };
  }

  const digits = normalizeWhatsAppPhone(phoneNumber);
  if (!digits) {
    return {
      ok: false,
      status: "invalid_phone",
      error:
        "Invalid phone number format. Use country code + number (10–15 digits).",
    };
  }

  const ws = getWorkspace(userId);
  const customer = findCustomerForPhone(ws.customers || [], digits, customerId);

  if (customer?.leadStatus === "Opted Out") {
    return {
      ok: false,
      status: "blocked_opted_out",
      error: `Cannot send: ${customer.name} has Opted Out.`,
    };
  }

  // Require explicit owner confirmation before sending
  if (!approved) {
    const prep = await prepareWhatsAppApproval({
      userId,
      phoneNumber: digits,
      message,
      customerId: customer?.id,
      templateName,
    });
    if (!prep.ok) {
      return {
        ok: false,
        status: "blocked",
        error: prep.error,
        missing: prep.missing,
      };
    }
    return {
      ok: false,
      status: "approval_required",
      approvalRequired: true,
      approval: prep.approval,
    };
  }

  const within24h = isWithin24Hours(
    getLastInboundTimestamp(ws, digits, customer)
  );
  const useTemplate = !within24h || Boolean(templateName);
  const effectiveTemplate = templateName || (!within24h ? "hello_world" : "");

  if (!within24h && !effectiveTemplate) {
    return {
      ok: false,
      status: "template_required",
      error:
        "Recipient is outside the 24-hour customer service window. An approved Meta WhatsApp template is required.",
    };
  }

  const matchedTpl = (ws.whatsappTemplates || []).find(
    (t) => t.name === effectiveTemplate
  );
  if (
    useTemplate &&
    matchedTpl?.category === "MARKETING" &&
    !customer?.marketingConsent
  ) {
    return {
      ok: false,
      status: "consent_required",
      error:
        "Marketing template blocked: customer has not given verified WhatsApp marketing consent.",
    };
  }

  const effectiveLang = templateLanguage || matchedTpl?.language || "en_US";
  const bodyParams =
    templateVariables && templateVariables.length > 0
      ? [
          {
            type: "body",
            parameters: templateVariables.map((val) => ({
              type: "text",
              text: val,
            })),
          },
        ]
      : undefined;

  const url = `https://graph.facebook.com/${encodeURIComponent(
    envStatus.graphApiVersion
  )}/${encodeURIComponent(env.whatsappPhoneNumberId)}/messages`;

  const metaPayload = useTemplate
    ? {
        messaging_product: "whatsapp",
        to: digits,
        type: "template",
        template: {
          name: effectiveTemplate,
          language: { code: effectiveLang },
          ...(bodyParams ? { components: bodyParams } : {}),
        },
      }
    : {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: digits,
        type: "text",
        text: { preview_url: false, body: message },
      };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.whatsappAccessToken}`,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify(metaPayload),
    });

    const data = (await res.json().catch(() => null)) as {
      messages?: Array<{ id?: string; message_status?: string }>;
      error?: {
        message?: string;
        error_user_msg?: string;
        code?: number;
      };
    } | null;

    if (!res.ok || !data?.messages?.[0]?.id) {
      const errMsg =
        data?.error?.error_user_msg ||
        data?.error?.message ||
        `Meta WhatsApp API failed with HTTP ${res.status}`;

      if (approvalId && ws.whatsappApprovals) {
        const apr = ws.whatsappApprovals.find((a) => a.id === approvalId);
        if (apr) {
          apr.status = "failed";
          apr.errorMessage = errMsg;
          saveWorkspace(userId, ws);
        }
      }

      appendAuditLog(userId, {
        actorId: userId,
        action: "whatsapp_send_failed",
        resourceType: "whatsapp_message",
        metadata: { phoneNumber: digits, status: res.status, error: errMsg },
      });

      return {
        ok: false,
        status: "failed",
        error: errMsg,
      };
    }

    const metaMessageId = data.messages[0].id;
    const msgStatus = data.messages[0].message_status || "sent";

    if (approvalId && ws.whatsappApprovals) {
      const apr = ws.whatsappApprovals.find((a) => a.id === approvalId);
      if (apr) {
        apr.status = "sent";
        apr.metaMessageId = metaMessageId;
      }
    }

    if (!ws.whatsappMessages) ws.whatsappMessages = [];
    ws.whatsappMessages.unshift({
      id: "wamsg-" + crypto.randomUUID().slice(0, 8),
      phoneNumber: digits,
      customerId: customer?.id,
      customerName: customer?.name,
      direction: "outbound",
      messageType: useTemplate ? "template" : "text",
      body: useTemplate ? `[Template: ${effectiveTemplate}] ${message}` : message,
      templateName: useTemplate ? effectiveTemplate : undefined,
      metaMessageId,
      status: msgStatus,
      createdAt: new Date().toISOString(),
    });
    saveWorkspace(userId, ws);

    // Persist outgoing message to Supabase when service role key is configured
    if (isSupabaseAdminConfigured()) {
      const { data: convs } = await supabaseAdminFetch<Array<{ id: string }>>(
        `conversations?phone_number=eq.${encodeURIComponent(digits)}&limit=1`
      );
      let convId = convs?.[0]?.id;
      if (!convId) {
        const { data: createdConv } = await supabaseAdminFetch<
          Array<{ id: string }>
        >("conversations", {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify({
            phone_number: digits,
            mode: "ai",
          }),
        });
        convId = createdConv?.[0]?.id;
      }
      if (convId) {
        await supabaseAdminFetch("messages", {
          method: "POST",
          body: JSON.stringify({
            conversation_id: convId,
            direction: "outbound",
            message_type: useTemplate ? "template" : "text",
            body: message,
            template_name: useTemplate ? effectiveTemplate : null,
            meta_message_id: metaMessageId,
            status: "sent",
          }),
        });
      }
    }

    appendAuditLog(userId, {
      actorId: userId,
      action: "whatsapp_message_sent",
      resourceType: "whatsapp_message",
      resourceId: metaMessageId,
      metadata: {
        phoneNumber: digits,
        messageType: useTemplate ? "template" : "text",
        status: msgStatus,
      },
    });

    return {
      ok: true,
      status: msgStatus,
      metaMessageId,
    };
  } catch (err) {
    const errMsg =
      err instanceof Error && err.name === "AbortError"
        ? "Meta WhatsApp API request timed out."
        : err instanceof Error
        ? err.message
        : "Network error contacting Meta WhatsApp Cloud API.";
    return {
      ok: false,
      status: "failed",
      error: errMsg,
    };
  } finally {
    clearTimeout(timeout);
  }
}
