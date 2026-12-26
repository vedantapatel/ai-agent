import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth";
import { env } from "@/lib/env";
import { isSupabaseAdminConfigured, supabaseAdminFetch } from "@/lib/supabase-server";
import { verifyWhatsAppConnection, getWhatsAppEnvStatus } from "@/lib/whatsapp";

export interface SystemIntegrationStatus {
  id: "gemini" | "supabase" | "whatsapp" | "worker" | "webhook";
  name: string;
  description: string;
  configured: boolean;
  connected: boolean;
  missingVars: string[];
  details: string;
  lastCheckedAt: string;
  error?: string;
}

async function testGeminiConnection(): Promise<{
  connected: boolean;
  error?: string;
  details: string;
}> {
  if (!env.geminiApiKey) {
    return {
      connected: false,
      error: "GEMINI_API_KEY is not set in .env",
      details: `Model: ${env.geminiModel}`,
    };
  }
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      env.geminiModel
    )}?key=${encodeURIComponent(env.geminiApiKey)}`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
      const d = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      return {
        connected: false,
        error: d?.error?.message || `HTTP ${res.status}`,
        details: `Model: ${env.geminiModel}`,
      };
    }
    return {
      connected: true,
      details: `Model: ${env.geminiModel} • Embeddings: ${env.geminiEmbeddingModel}`,
    };
  } catch (err) {
    return {
      connected: false,
      error: err instanceof Error ? err.message : "Network error",
      details: `Model: ${env.geminiModel}`,
    };
  }
}

async function testSupabaseConnection(): Promise<{
  connected: boolean;
  error?: string;
  details: string;
}> {
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    return {
      connected: false,
      error: "Missing NEXT_PUBLIC_SUPABASE_URL or publishable/anon key",
      details: "Supabase PostgreSQL + pgvector",
    };
  }
  if (!isSupabaseAdminConfigured()) {
    return {
      connected: false,
      error: "SUPABASE_SERVICE_ROLE_KEY is missing in .env (required for server-side writes)",
      details: env.supabaseUrl,
    };
  }
  const { error } = await supabaseAdminFetch("customers?select=id&limit=1");
  return {
    connected: !error,
    error: error || undefined,
    details: env.supabaseUrl,
  };
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const now = new Date().toISOString();
  const waEnv = getWhatsAppEnvStatus();
  const [waCheck, sbCheck] = await Promise.all([
    verifyWhatsAppConnection(),
    testSupabaseConnection(),
  ]);

  const sections: SystemIntegrationStatus[] = [
    {
      id: "gemini",
      name: "Gemini AI",
      description: "Primary reasoning, function calling, and 768-dim embeddings engine.",
      configured: Boolean(env.geminiApiKey),
      connected: Boolean(env.geminiApiKey),
      missingVars: env.geminiApiKey ? [] : ["GEMINI_API_KEY"],
      details: `Model: ${env.geminiModel} • Embedding: ${env.geminiEmbeddingModel}`,
      lastCheckedAt: now,
    },
    {
      id: "supabase",
      name: "Supabase",
      description: "PostgreSQL database, pgvector RAG, Storage, and pgmq queues.",
      configured: Boolean(env.supabaseUrl && env.supabaseAnonKey),
      connected: sbCheck.connected,
      missingVars: [
        ...(!env.supabaseUrl ? ["NEXT_PUBLIC_SUPABASE_URL"] : []),
        ...(!env.supabaseAnonKey ? ["NEXT_PUBLIC_SUPABASE_ANON_KEY"] : []),
        ...(!env.supabaseServiceRoleKey ? ["SUPABASE_SERVICE_ROLE_KEY"] : []),
      ],
      details: sbCheck.details,
      error: sbCheck.error,
      lastCheckedAt: now,
    },
    {
      id: "whatsapp",
      name: "WhatsApp Cloud API",
      description: "Official Meta Graph API for inbound & outbound customer messaging.",
      configured: waEnv.configured,
      connected: waCheck.connected,
      missingVars: waEnv.missing,
      details: waCheck.connected
        ? `Verified: ${waCheck.verifiedName || "Active"} (${waCheck.displayPhoneNumber || ""})`
        : `Graph API ${waEnv.graphApiVersion}`,
      error: waCheck.error,
      lastCheckedAt: now,
    },
    {
      id: "worker",
      name: "Background Worker",
      description: "Scheduled job & pgmq queue execution for campaigns and automations.",
      configured: Boolean(env.cronSecret),
      connected: Boolean(env.cronSecret),
      missingVars: env.cronSecret ? [] : ["CRON_SECRET"],
      details: env.cronSecret
        ? "CRON_SECRET configured for scheduled worker"
        : "Add CRON_SECRET in .env to secure scheduled worker endpoints",
      lastCheckedAt: now,
    },
    {
      id: "webhook",
      name: "Webhook Configuration",
      description: "Meta WhatsApp webhook verification & X-Hub-Signature-256 validation.",
      configured: Boolean(env.whatsappWebhookVerifyToken && env.metaAppSecret),
      connected: Boolean(env.whatsappWebhookVerifyToken && env.metaAppSecret),
      missingVars: [
        ...(!env.whatsappWebhookVerifyToken ? ["WHATSAPP_WEBHOOK_VERIFY_TOKEN"] : []),
        ...(!env.metaAppSecret ? ["META_APP_SECRET"] : []),
      ],
      details: "Endpoint: /api/webhooks/whatsapp (GET + POST)",
      lastCheckedAt: now,
    },
  ];

  return NextResponse.json({ sections });
}

const testSchema = z.object({
  target: z.enum(["gemini", "supabase", "whatsapp"]),
});

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = testSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid test target" }, { status: 400 });
  }

  if (parsed.data.target === "gemini") {
    return NextResponse.json(await testGeminiConnection());
  }
  if (parsed.data.target === "supabase") {
    return NextResponse.json(await testSupabaseConnection());
  }
  return NextResponse.json(await verifyWhatsAppConnection());
}
