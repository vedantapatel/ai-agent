import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { env } from "@/lib/env";
import { getWorkspace } from "@/lib/store";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ws = getWorkspace(user.id);
  const latestBriefing = ws.briefings[0];
  const highPriorityCount = ws.alerts.filter(
    (a) => a.priority === "High" && a.status === "Triggered"
  ).length;

  return NextResponse.json({
    user,
    aiMode: env.geminiApiKey ? "live" : "simulation",
    integrations: ws.integrations,
    briefing: latestBriefing,
    alertsCount: ws.alerts.filter((a) => a.status === "Triggered").length,
    highPriorityCount,
    scheduleCount: ws.customBriefings.length,
    followUpsCount: latestBriefing.counts["Follow-Ups"],
  });
}
