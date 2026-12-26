import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";
import { getMainUser, getWorkspace, saveWorkspace } from "@/lib/store";
import { processIncomingWhatsAppMessage } from "@/lib/whatsapp-ai";
import { getAuthoritativeAutoReplySetting } from "@/lib/whatsapp-settings";

export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("hub.mode");
  const token = req.nextUrl.searchParams.get("hub.verify_token");
  const challenge = req.nextUrl.searchParams.get("hub.challenge");

  if (!env.whatsappWebhookVerifyToken) {
    return NextResponse.json(
      { error: "WHATSAPP_WEBHOOK_VERIFY_TOKEN not configured" },
      { status: 503 }
    );
  }

  if (mode === "subscribe" && token && challenge) {
    const a = Buffer.from(token);
    const b = Buffer.from(env.whatsappWebhookVerifyToken);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return new NextResponse(challenge, { status: 200 });
    }
  }

  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

function verifyMetaSignature(rawBody: string, signatureHeader: string | null): boolean {
  if (!env.metaAppSecret || !signatureHeader) return false;
  const expected =
    "sha256=" +
    crypto
      .createHmac("sha256", env.metaAppSecret)
      .update(rawBody)
      .digest("hex");
  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const sig = req.headers.get("x-hub-signature-256");

  if (!verifyMetaSignature(rawBody, sig)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  const payload = JSON.parse(rawBody) as {
    entry?: Array<{
      changes?: Array<{
        value?: {
          messages?: Array<{
            id: string;
            from: string;
            timestamp: string;
            type: string;
            text?: { body: string };
          }>;
          statuses?: Array<{
            id: string;
            status: string;
            recipient_id: string;
          }>;
          contacts?: Array<{ profile?: { name?: string }; wa_id: string }>;
        };
      }>;
    }>;
  };

  const mainUser = await getMainUser();
  const ws = getWorkspace(mainUser.id);
  if (!ws.processedWebhookIds) ws.processedWebhookIds = [];
  if (!ws.whatsappMessages) ws.whatsappMessages = [];
  if (!ws.whatsappConversations) ws.whatsappConversations = [];
  const authSetting = await getAuthoritativeAutoReplySetting(mainUser.id);
  const globalAutoReply = authSetting.autoReplyEnabled;
  const inboundToProcess: Array<{
    phoneNumber: string;
    customerName: string;
    messageBody: string;
    metaMessageId: string;
  }> = [];

  for (const entry of payload.entry || []) {
    for (const change of entry.changes || []) {
      const value = change.value;
      if (!value) continue;

      for (const msg of value.messages || []) {
        if (ws.processedWebhookIds.includes(msg.id)) continue;
        ws.processedWebhookIds.unshift(msg.id);
        ws.processedWebhookIds = ws.processedWebhookIds.slice(0, 500);

        const contactName =
          value.contacts?.find((c) => c.wa_id === msg.from)?.profile?.name ||
          msg.from;
        const bodyText = msg.text?.body || `[${msg.type} message]`;
        const now = new Date().toISOString();

        ws.whatsappMessages.unshift({
          id: "wamsg-" + crypto.randomUUID().slice(0, 8),
          phoneNumber: msg.from,
          customerName: contactName,
          direction: "inbound",
          messageType: msg.type === "text" ? "text" : "media",
          body: bodyText,
          metaMessageId: msg.id,
          status: "received",
          createdAt: now,
        });

        const existingConv = ws.whatsappConversations.find(
          (c) => c.phoneNumber === msg.from
        );
        const matchedCustomer = (ws.customers || []).find(
          (c) => c.phone.replace(/[^\d]/g, "") === msg.from.replace(/[^\d]/g, "")
        );
        if (matchedCustomer) {
          matchedCustomer.lastConversationAt = now;
        }
        const requestsHuman = /human|agent|representative|support|person/i.test(
          bodyText
        );
        if (existingConv) {
          existingConv.lastMessageAt = now;
          existingConv.lastMessagePreview = bodyText;
          if (requestsHuman) {
            existingConv.humanHandoff = true;
            existingConv.aiEnabled = false;
          }
        } else {
          ws.whatsappConversations.unshift({
            phoneNumber: msg.from,
            customerName: contactName,
            aiEnabled: globalAutoReply && !requestsHuman,
            humanHandoff: requestsHuman,
            lastMessageAt: now,
            lastMessagePreview: bodyText,
          });
        }

        inboundToProcess.push({
          phoneNumber: msg.from,
          customerName: contactName,
          messageBody: bodyText,
          metaMessageId: msg.id,
        });
      }

      for (const st of value.statuses || []) {
        const target = ws.whatsappMessages.find(
          (m) => m.metaMessageId === st.id
        );
        if (target) target.status = st.status;
      }
    }
  }

  saveWorkspace(mainUser.id, ws);

  for (const item of inboundToProcess) {
    await processIncomingWhatsAppMessage({
      userId: mainUser.id,
      ownerName: mainUser.name,
      phoneNumber: item.phoneNumber,
      customerName: item.customerName,
      messageBody: item.messageBody,
      metaMessageId: item.metaMessageId,
    });
  }

  return NextResponse.json({ received: true, processed: inboundToProcess.length });
}
