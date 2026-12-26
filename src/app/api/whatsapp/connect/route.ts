import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth";
import { env } from "@/lib/env";
import { appendAuditLog, getWorkspace } from "@/lib/store";
import { isSupabaseAdminConfigured, supabaseAdminFetch } from "@/lib/supabase-server";
import { verifyWhatsAppConnection } from "@/lib/whatsapp";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [graphStatus, ws] = await Promise.all([
    verifyWhatsAppConnection(),
    Promise.resolve(getWorkspace(user.id)),
  ]);

  interface DbConnRow {
    status?: string;
    waba_id?: string;
    phone_number_id?: string;
    display_phone_number?: string;
    verified_name?: string;
    last_webhook_at?: string;
    last_error?: string;
  }
  let dbConn: DbConnRow | null = null;

  if (isSupabaseAdminConfigured()) {
    const { data } = await supabaseAdminFetch<DbConnRow[]>(
      `whatsapp_connections?organization_id=eq.${encodeURIComponent(user.id)}&limit=1`
    );
    if (data && data.length > 0) dbConn = data[0];
  }

  const lastInbound = (ws.whatsappMessages || []).find(
    (m) => m.direction === "inbound"
  );

  const state =
    dbConn?.status === "Disconnected"
      ? "Disconnected"
      : graphStatus.connected
      ? "Connected"
      : env.whatsappAccessToken && env.whatsappPhoneNumberId
      ? "Reconnection Required"
      : "Not Connected";

  return NextResponse.json({
    connectionMethod: "Meta WhatsApp Cloud API",
    state,
    connected: graphStatus.connected && dbConn?.status !== "Disconnected",
    displayPhoneNumber:
      graphStatus.displayPhoneNumber || dbConn?.display_phone_number || "",
    verifiedName: graphStatus.verifiedName || dbConn?.verified_name || "",
    wabaId: env.whatsappBusinessAccountId || dbConn?.waba_id || "",
    phoneNumberId: env.whatsappPhoneNumberId || dbConn?.phone_number_id || "",
    lastWebhookAt: lastInbound?.createdAt || dbConn?.last_webhook_at || null,
    error: graphStatus.error || dbConn?.last_error || null,
  });
}

export async function DELETE(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (isSupabaseAdminConfigured()) {
    await supabaseAdminFetch("whatsapp_connections?on_conflict=organization_id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({
        organization_id: user.id,
        status: "Disconnected",
        encrypted_access_token: null,
        updated_at: new Date().toISOString(),
      }),
    });
  }

  appendAuditLog(user.id, {
    actorId: user.id,
    action: "whatsapp_disconnected",
    resourceType: "whatsapp_connection",
    resourceId: user.id,
  });

  return NextResponse.json({ ok: true, state: "Disconnected" });
}
