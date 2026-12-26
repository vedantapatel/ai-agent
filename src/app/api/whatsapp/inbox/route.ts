import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth";
import { getWorkspace, saveWorkspace } from "@/lib/store";
import { send_whatsapp_message, verifyWhatsAppConnection } from "@/lib/whatsapp";
import {
  getAuthoritativeAutoReplySetting,
  setAuthoritativeAutoReplySetting,
} from "@/lib/whatsapp-settings";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ws = getWorkspace(user.id);
  const q = req.nextUrl.searchParams.get("q")?.trim().toLowerCase() || "";

  // Build conversation list from stored conversations + messages
  const convMap = new Map(
    (ws.whatsappConversations || []).map((c) => [c.phoneNumber, { ...c }])
  );
  for (const m of ws.whatsappMessages || []) {
    if (!convMap.has(m.phoneNumber)) {
      convMap.set(m.phoneNumber, {
        phoneNumber: m.phoneNumber,
        customerId: m.customerId,
        customerName: m.customerName || m.phoneNumber,
        aiEnabled: true,
        humanHandoff: false,
        lastMessageAt: m.createdAt,
        lastMessagePreview: m.body,
      });
    }
  }

  const conversations = Array.from(convMap.values()).filter((c) => {
    if (!q) return true;
    return (
      c.customerName.toLowerCase().includes(q) ||
      c.phoneNumber.includes(q) ||
      c.lastMessagePreview.toLowerCase().includes(q)
    );
  });

  const [connection, autoReplyMeta] = await Promise.all([
    verifyWhatsAppConnection(),
    getAuthoritativeAutoReplySetting(user.id),
  ]);

  return NextResponse.json({
    conversations,
    messages: ws.whatsappMessages || [],
    customers: ws.customers || [],
    globalAutoReply: autoReplyMeta.autoReplyEnabled,
    autoReplyMeta,
    processingLogs: ws.whatsappProcessingLogs || [],
    connection,
  });
}

const patchSchema = z.object({
  phoneNumber: z.string().min(6).optional(),
  aiEnabled: z.boolean().optional(),
  humanHandoff: z.boolean().optional(),
  globalAutoReply: z.boolean().optional(),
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
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const ws = getWorkspace(user.id);
  if (typeof parsed.data.globalAutoReply === "boolean") {
    const updated = await setAuthoritativeAutoReplySetting({
      organizationId: user.id,
      enabled: parsed.data.globalAutoReply,
      updatedBy: user.email || user.name || user.id,
    });
    if (!parsed.data.phoneNumber) {
      return NextResponse.json({
        globalAutoReply: updated.autoReplyEnabled,
        autoReplyMeta: updated,
      });
    }
  }
  if (!parsed.data.phoneNumber) {
    return NextResponse.json({ error: "phoneNumber required" }, { status: 400 });
  }
  if (!ws.whatsappConversations) ws.whatsappConversations = [];
  let conv = ws.whatsappConversations.find(
    (c) => c.phoneNumber === parsed.data.phoneNumber
  );
  if (!conv) {
    conv = {
      phoneNumber: parsed.data.phoneNumber,
      customerName: parsed.data.phoneNumber,
      aiEnabled: true,
      humanHandoff: false,
      lastMessageAt: new Date().toISOString(),
      lastMessagePreview: "",
    };
    ws.whatsappConversations.unshift(conv);
  }
  if (typeof parsed.data.aiEnabled === "boolean") {
    conv.aiEnabled = parsed.data.aiEnabled;
  }
  if (typeof parsed.data.humanHandoff === "boolean") {
    conv.humanHandoff = parsed.data.humanHandoff;
    if (conv.humanHandoff) conv.aiEnabled = false;
  }
  saveWorkspace(user.id, ws);
  return NextResponse.json({ conversation: conv });
}

const sendSchema = z.object({
  phoneNumber: z.string().min(10),
  message: z.string().min(1).max(2000),
  templateName: z.string().optional(),
});

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = sendSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid message payload" }, { status: 400 });
  }

  const res = await send_whatsapp_message({
    userId: user.id,
    phoneNumber: parsed.data.phoneNumber,
    message: parsed.data.message,
    templateName: parsed.data.templateName,
    approved: true, // Explicit owner manual send from Inbox UI
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error, status: res.status }, { status: 400 });
  }
  return NextResponse.json(res);
}
