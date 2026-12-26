import { env } from "./env";

export function isSupabaseAdminConfigured(): boolean {
  return Boolean(env.supabaseUrl && env.supabaseServiceRoleKey);
}

export async function supabaseAdminFetch<T = unknown>(
  tablePath: string,
  options: RequestInit = {}
): Promise<{ data: T | null; error: string | null }> {
  if (!isSupabaseAdminConfigured()) {
    return { data: null, error: "SUPABASE_SERVICE_ROLE_KEY not configured" };
  }

  const url = `${env.supabaseUrl}/rest/v1/${tablePath}`;
  const headers = new Headers(options.headers);
  headers.set("apikey", env.supabaseServiceRoleKey);
  headers.set("Authorization", `Bearer ${env.supabaseServiceRoleKey}`);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  try {
    const res = await fetch(url, { ...options, headers, cache: "no-store" });
    if (!res.ok) {
      const errText = await res.text();
      return { data: null, error: errText || `HTTP ${res.status}` };
    }
    if (res.status === 204) return { data: null, error: null };
    const text = await res.text();
    return { data: text ? (JSON.parse(text) as T) : null, error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : "Supabase fetch failed",
    };
  }
}
