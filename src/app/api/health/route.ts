import { NextResponse } from "next/server";
import { env } from "@/lib/env";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    app: env.appName,
    aiMode: env.geminiApiKey ? "live" : "simulation",
    encryption: "AES-256-GCM",
    timestamp: new Date().toISOString(),
  });
}
