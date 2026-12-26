import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth";
import { getWorkspace, saveWorkspace } from "@/lib/store";
import { send_whatsapp_message, verifyWhatsAppConnection } from "@/lib/whatsapp";

const approveSchema = z.object({
  approvalId: z.string().min(1),
  templateName: z.string().max(100).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const status = await verifyWhatsAppConnection();
  return NextResponse.json(status);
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
  const parsed = approveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid approvalId" }, { status: 400 });
  }

  const ws = getWorkspace(user.id);
  const apr = (ws.whatsappApprovals || []).find(
    (a) => a.id === parsed.data.approvalId
  );
  if (!apr) {
    return NextResponse.json(
      { error: "Pending WhatsApp approval not found" },
      { status: 404 }
    );
  }

  const result = await send_whatsapp_message({
    userId: user.id,
    phoneNumber: apr.phoneNumber,
    message: apr.messageBody,
    customerId: apr.customerId,
    templateName: parsed.data.templateName || apr.templateName,
    approved: true,
    approvalId: apr.id,
  });

  // Sync updated approval status into chatHistory so UI reflects persisted state
  const updatedWs = getWorkspace(user.id);
  updatedWs.chatHistory = updatedWs.chatHistory.map((m) => {
    if (m.pendingApproval?.id !== apr.id) return m;
    return {
      ...m,
      pendingApproval: {
        ...m.pendingApproval,
        status: result.ok ? "sent" : "failed",
        metaMessageId: result.metaMessageId,
        errorMessage: result.error,
      },
    };
  });
  saveWorkspace(user.id, updatedWs);

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, status: result.status, error: result.error },
      { status: 400 }
    );
  }

  return NextResponse.json({
    ok: true,
    status: result.status,
    metaMessageId: result.metaMessageId,
  });
}

export async function DELETE(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const approvalId = req.nextUrl.searchParams.get("approvalId");
  if (!approvalId) {
    return NextResponse.json({ error: "approvalId required" }, { status: 400 });
  }

  const ws = getWorkspace(user.id);
  const apr = (ws.whatsappApprovals || []).find((a) => a.id === approvalId);
  if (apr) {
    apr.status = "rejected";
  }
  ws.chatHistory = ws.chatHistory.map((m) => {
    if (m.pendingApproval?.id !== approvalId) return m;
    return {
      ...m,
      pendingApproval: {
        ...m.pendingApproval,
        status: "rejected",
      },
    };
  });
  saveWorkspace(user.id, ws);
  return NextResponse.json({ ok: true });
}
