import crypto from "crypto";
import { runAgentQuery } from "./gemini";
import { getWorkspace, saveWorkspace } from "./store";
import { ChatMessage, WhatsAppAiStage } from "./types";
import { send_whatsapp_message } from "./whatsapp";
import { getAuthoritativeAutoReplySetting } from "./whatsapp-settings";

function sanitizeError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err || "Unknown error");
  return msg
    .replace(/key=[^&\s]+/gi, "key=[REDACTED]")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
    .slice(0, 240);
}

function appendProcessingLog(
  userId: string,
  metaMessageId: string,
  phoneNumber: string,
  stage: WhatsAppAiStage,
  detail: string
) {
  const ws = getWorkspace(userId);
  if (!ws.whatsappProcessingLogs) ws.whatsappProcessingLogs = [];
  ws.whatsappProcessingLogs.unshift({
    id: "walog-" + crypto.randomUUID().slice(0, 8),
    metaMessageId,
    phoneNumber,
    stage,
    detail: detail.slice(0, 300),
    createdAt: new Date().toISOString(),
  });
  ws.whatsappProcessingLogs = ws.whatsappProcessingLogs.slice(0, 200);
  saveWorkspace(userId, ws);
}

export async function processIncomingWhatsAppMessage({
  userId,
  ownerName,
  phoneNumber,
  customerName,
  messageBody,
  metaMessageId,
}: {
  userId: string;
  ownerName: string;
  phoneNumber: string;
  customerName: string;
  messageBody: string;
  metaMessageId: string;
}): Promise<{ ok: boolean; status: string; detail?: string }> {
  appendProcessingLog(
    userId,
    metaMessageId,
    phoneNumber,
    "message_received",
    `Received inbound message from ${customerName} (${phoneNumber})`
  );

  try {
    const ws = getWorkspace(userId);

    // Prevent duplicate AI reply for the same Meta message ID
    const alreadyReplied = (ws.whatsappProcessingLogs || []).some(
      (l) =>
        l.metaMessageId === metaMessageId &&
        (l.stage === "reply_sent" || l.stage === "gemini_processing")
    );
    if (alreadyReplied) {
      appendProcessingLog(
        userId,
        metaMessageId,
        phoneNumber,
        "skipped",
        "Duplicate webhook event ignored."
      );
      return { ok: true, status: "duplicate_skipped" };
    }

    const initialSetting = await getAuthoritativeAutoReplySetting(userId);
    const conv = (ws.whatsappConversations || []).find(
      (c) => c.phoneNumber === phoneNumber
    );

    if (!initialSetting.autoReplyEnabled) {
      appendProcessingLog(
        userId,
        metaMessageId,
        phoneNumber,
        "skipped",
        "Global AI Auto-Reply is OFF."
      );
      return { ok: true, status: "global_auto_reply_off" };
    }

    if (conv?.humanHandoff) {
      appendProcessingLog(
        userId,
        metaMessageId,
        phoneNumber,
        "skipped",
        "Human Mode is active for this conversation."
      );
      return { ok: true, status: "human_mode" };
    }

    if (conv && !conv.aiEnabled) {
      appendProcessingLog(
        userId,
        metaMessageId,
        phoneNumber,
        "skipped",
        "AI is paused for this conversation."
      );
      return { ok: true, status: "ai_paused" };
    }

    const normalizedDigits = phoneNumber.replace(/[^\d]/g, "");
    const customer = (ws.customers || []).find(
      (c) => c.phone.replace(/[^\d]/g, "") === normalizedDigits
    );

    if (customer?.leadStatus === "Opted Out") {
      appendProcessingLog(
        userId,
        metaMessageId,
        phoneNumber,
        "skipped",
        `Customer ${customer.name} has Opted Out.`
      );
      return { ok: true, status: "opted_out" };
    }

    appendProcessingLog(
      userId,
      metaMessageId,
      phoneNumber,
      "customer_identified",
      customer
        ? `Matched CRM customer: ${customer.name} (${customer.leadStatus})`
        : `New/unmatched contact: ${customerName} (${phoneNumber})`
    );

    // Load central AI Employee instructions, memory, and RAG knowledge
    const instructions = ws.agentInstructions;
    const memoryNotes = (ws.agentMemory || [])
      .slice(0, 8)
      .map((m) => `- [${m.category}] ${m.title}: ${m.content}`)
      .join("\n");

    const queryWords = messageBody
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 2);
    const relevantDocs = (ws.knowledgeDocuments || [])
      .filter((d) => {
        const docText = d.chunks.map((c) => c.content).join(" ");
        const hay = `${d.title} ${d.category} ${docText}`.toLowerCase();
        return queryWords.length === 0 || queryWords.some((w) => hay.includes(w));
      })
      .slice(0, 4)
      .map((d) => {
        const docText = d.chunks.map((c) => c.content).join(" ");
        return `[${d.title}] ${docText.slice(0, 600)}`;
      })
      .join("\n\n");

    // Load recent WhatsApp conversation history for this phone number
    const recentMsgs = (ws.whatsappMessages || [])
      .filter((m) => m.phoneNumber === phoneNumber)
      .slice(0, 12)
      .reverse();

    const history: ChatMessage[] = recentMsgs
      .filter((m) => m.metaMessageId !== metaMessageId)
      .map((m) => ({
        id: m.id,
        role: m.direction === "outbound" ? "assistant" : "user",
        content: m.body,
        timestamp: m.createdAt,
      }));

    const contextPrompt = [
      `[WHATSAPP CUSTOMER MESSAGE]`,
      `Customer Name: ${customer?.name || customerName}`,
      `Phone: ${phoneNumber}`,
      instructions
        ? `AI Employee Persona: ${instructions.employeeName} (${instructions.employeeRole}) at ${instructions.businessName}. Tone: ${instructions.tone}. Working Hours: ${instructions.workingHours}. Instructions: ${instructions.systemInstructions}`
        : "",
      memoryNotes ? `Customer/Workspace Memory:\n${memoryNotes}` : "",
      relevantDocs ? `Relevant Company Knowledge:\n${relevantDocs}` : "",
      `Rules: Reply directly to the customer in a natural, concise WhatsApp message (no markdown tables). Match the customer's language (English, Hindi, or Hinglish). Never invent product prices or facts; use search_knowledge_base if needed. Do NOT call send_whatsapp_message tool—just output the exact reply text.`,
      `Customer says: "${messageBody}"`,
    ]
      .filter(Boolean)
      .join("\n\n");

    appendProcessingLog(
      userId,
      metaMessageId,
      phoneNumber,
      "gemini_processing",
      "Sending context and history to Gemini AI Employee..."
    );

    const connectedApps = (ws.integrations || [])
      .filter((i) => i.connected)
      .map((i) => i.id);

    const briefing = ws.briefings?.[0] || {
      id: "wa-briefing",
      title: "WhatsApp Customer Support",
      summary: "",
      priorities: [],
      generatedAt: new Date().toISOString(),
    };

    const aiResult = await runAgentQuery({
      query: contextPrompt,
      history,
      briefing,
      connectedApps,
      ownerName,
      userId,
      requestId: `wa-${metaMessageId}`,
    });

    const replyText = aiResult.content.trim().slice(0, 1800);
    if (!replyText) {
      throw new Error("Gemini returned an empty response.");
    }

    appendProcessingLog(
      userId,
      metaMessageId,
      phoneNumber,
      "ai_response_generated",
      `Generated ${replyText.length} char reply.`
    );

    // Re-check authoritative setting and conversation mode immediately before sending
    const finalSetting = await getAuthoritativeAutoReplySetting(userId);
    const latestWs = getWorkspace(userId);
    const latestConv = (latestWs.whatsappConversations || []).find(
      (c) => c.phoneNumber === phoneNumber
    );
    if (
      !finalSetting.autoReplyEnabled ||
      finalSetting.settingVersion !== initialSetting.settingVersion ||
      latestConv?.humanHandoff ||
      (latestConv && !latestConv.aiEnabled)
    ) {
      appendProcessingLog(
        userId,
        metaMessageId,
        phoneNumber,
        "skipped",
        "Aborted send: Auto-Reply was disabled or switched to Human Mode while Gemini was processing."
      );
      return { ok: true, status: "aborted_by_setting_change" };
    }

    appendProcessingLog(
      userId,
      metaMessageId,
      phoneNumber,
      "whatsapp_sending",
      `Sending reply to ${phoneNumber} via WhatsApp Cloud API...`
    );

    const sendRes = await send_whatsapp_message({
      userId,
      phoneNumber,
      message: replyText,
      customerId: customer?.id,
      approved: true,
    });

    if (!sendRes.ok) {
      throw new Error(sendRes.error || `WhatsApp send failed (${sendRes.status})`);
    }

    appendProcessingLog(
      userId,
      metaMessageId,
      phoneNumber,
      "reply_sent",
      `Reply sent successfully (Meta ID: ${sendRes.metaMessageId || "n/a"}).`
    );

    return { ok: true, status: "reply_sent" };
  } catch (err) {
    const safeErr = sanitizeError(err);
    appendProcessingLog(
      userId,
      metaMessageId,
      phoneNumber,
      "processing_failed",
      safeErr
    );
    return { ok: false, status: "processing_failed", detail: safeErr };
  }
}
