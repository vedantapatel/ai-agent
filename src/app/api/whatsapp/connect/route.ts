import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth";
import { encryptSecret } from "@/lib/crypto";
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
      : dbConn?.status || "Not Connected";

  return NextResponse.json({
    state,
    connected: graphStatus.connected && dbConn?.status !== "Disconnected",
    displayPhoneNumber:
      graphStatus.displayPhoneNumber || dbConn?.display_phone_number || "",
    verifiedName: graphStatus.verifiedName || dbConn?.verified_name || "",
    wabaId: env.whatsappBusinessAccountId || dbConn?.waba_id || "",
    phoneNumberId: env.whatsappPhoneNumberId || dbConn?.phone_number_id || "",
    lastWebhookAt: lastInbound?.createdAt || dbConn?.last_webhook_at || null,
    error: graphStatus.error || dbConn?.last_error || null,
    embeddedSignupConfigured: Boolean(
      process.env.NEXT_PUBLIC_META_APP_ID &&
        process.env.NEXT_PUBLIC_META_EMBEDDED_SIGNUP_CONFIG_ID
    ),
  });
}

const connectSchema = z.object({
  code: z.string().min(4),
  wabaId: z.string().optional(),
  phoneNumberId: z.string().optional(),
});

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = connectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid authorization code" }, { status: 400 });
  }

  if (!env.metaAppId || !env.metaAppSecret) {
    return NextResponse.json(
      {
        error:
          "META_APP_ID and META_APP_SECRET must be configured on the server to exchange Embedded Signup codes.",
      },
      { status: 503 }
    );
  }

  const tokenUrl = new URL(
    `https://graph.facebook.com/${env.metaGraphApiVersion}/oauth/access_token`
  );
  tokenUrl.searchParams.set("client_id", env.metaAppId);
  tokenUrl.searchParams.set("client_secret", env.metaAppSecret);
  tokenUrl.searchParams.set("code", parsed.data.code);

  const tokenRes = await fetch(tokenUrl.toString(), { cache: "no-store" });
  const tokenRaw = await tokenRes.text();
  let tokenJson: {
    access_token?: string;
    error?: { message?: string };
  } = {};
  if (tokenRaw.trim()) {
    try {
      tokenJson = JSON.parse(tokenRaw);
    } catch {
      return NextResponse.json(
        {
          error: `Meta OAuth returned non-JSON response (HTTP ${tokenRes.status}).`,
        },
        { status: 502 }
      );
    }
  }

  if (!tokenRes.ok || !tokenJson.access_token) {
    return NextResponse.json(
      {
        error:
          tokenJson.error?.message ||
          `Meta OAuth token exchange failed (HTTP ${tokenRes.status}). Check META_APP_ID and META_APP_SECRET.`,
      },
      { status: 400 }
    );
  }

  const encryptedToken = encryptSecret(tokenJson.access_token);
  const now = new Date().toISOString();

  if (isSupabaseAdminConfigured()) {
    await supabaseAdminFetch("whatsapp_connections?on_conflict=organization_id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({
        organization_id: user.id,
        status: "Connected",
        waba_id: parsed.data.wabaId || env.whatsappBusinessAccountId || null,
        phone_number_id:
          parsed.data.phoneNumberId || env.whatsappPhoneNumberId || null,
        encrypted_access_token: encryptedToken,
        updated_at: now,
      }),
    });
  }

  appendAuditLog(user.id, {
    actorId: user.id,
    action: "whatsapp_embedded_signup_connected",
    resourceType: "whatsapp_connection",
    resourceId: parsed.data.wabaId || env.whatsappBusinessAccountId || "unknown",
  });

  return NextResponse.json({ ok: true, state: "Connected" });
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
