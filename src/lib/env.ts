import crypto from "crypto";

// Ephemeral dev-only secret generated once per process if AUTH_SECRET is blank in .env
const globalForEnv = globalThis as unknown as {
  __devAuthSecret?: string;
  __devEncKey?: string;
};

function getAuthSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured && configured.length >= 32) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SECURITY ERROR: AUTH_SECRET must be set to at least 32 characters in production."
    );
  }
  if (!globalForEnv.__devAuthSecret) {
    // Deterministic in dev across hot reloads via a process-local random fallback
    globalForEnv.__devAuthSecret = crypto
      .createHash("sha256")
      .update("omnisync-dev-auth-fallback-" + process.cwd())
      .digest("hex");
  }
  return globalForEnv.__devAuthSecret;
}

function getEncryptionKey(): Buffer {
  const configured = process.env.ENCRYPTION_KEY?.trim();
  if (configured && /^[0-9a-fA-F]{64}$/.test(configured)) {
    return Buffer.from(configured, "hex");
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SECURITY ERROR: ENCRYPTION_KEY must be a 64-char hex string (32 bytes) in production."
    );
  }
  if (!globalForEnv.__devEncKey) {
    globalForEnv.__devEncKey = crypto
      .createHash("sha256")
      .update("omnisync-dev-enc-fallback-" + process.cwd())
      .digest("hex");
  }
  return Buffer.from(globalForEnv.__devEncKey, "hex");
}

export const env = {
  appName: process.env.NEXT_PUBLIC_APP_NAME || "UmiyaVoice.ai",
  appUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  mainAccountName: process.env.MAIN_ACCOUNT_NAME?.trim() || "Arvind Patel",
  mainAccountEmail: process.env.MAIN_ACCOUNT_EMAIL?.trim() || "arvind.patel@umiyavoice.ai",
  isProd: process.env.NODE_ENV === "production",
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || "",
  geminiModel: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
  geminiEmbeddingModel:
    process.env.GEMINI_EMBEDDING_MODEL?.trim() || "gemini-embedding-001",
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "",
  supabaseAnonKey:
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    "",
  supabasePublishableKey:
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || "",
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "",
  cronSecret: process.env.CRON_SECRET?.trim() || "",
  metaAppId: process.env.META_APP_ID?.trim() || "",
  metaAppSecret: process.env.META_APP_SECRET?.trim() || "",
  metaBusinessId: process.env.META_BUSINESS_ID?.trim() || "",
  whatsappAccessToken: process.env.WHATSAPP_ACCESS_TOKEN?.trim() || "",
  whatsappBusinessAccountId:
    process.env.WHATSAPP_BUSINESS_ACCOUNT_ID?.trim() || "",
  whatsappPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || "",
  whatsappWebhookVerifyToken:
    process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN?.trim() || "",
  metaGraphApiVersion: process.env.META_GRAPH_API_VERSION?.trim() || "v22.0",
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX_REQUESTS || 60),
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000),
  getAuthSecret,
  getEncryptionKey,
  integrationsConfigured: {
    gmail: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    whatsapp: Boolean(
      process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
    ),
    slack: Boolean(process.env.SLACK_BOT_TOKEN),
    telegram: Boolean(process.env.TELEGRAM_BOT_TOKEN),
    discord: Boolean(process.env.DISCORD_BOT_TOKEN),
    outlook: Boolean(
      process.env.MICROSOFT_CLIENT_ID && process.env.MICROSOFT_CLIENT_SECRET
    ),
    linkedin: Boolean(
      process.env.LINKEDIN_CLIENT_ID && process.env.LINKEDIN_CLIENT_SECRET
    ),
  },
};
