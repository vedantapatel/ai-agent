import { NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";
import { processCampaignBatch } from "@/lib/campaign-worker";
import { isSupabaseAdminConfigured, supabaseAdminFetch } from "@/lib/supabase-server";

interface CampaignJobRow {
  id: string;
  organization_id: string;
  campaign_id: string;
  attempts: number;
}

async function runWorker(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || "";
  if (env.cronSecret && authHeader !== `Bearer ${env.cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({ ok: true, processed: 0, note: "Supabase not configured" });
  }

  const now = new Date().toISOString();
  const { data: jobs } = await supabaseAdminFetch<CampaignJobRow[]>(
    `campaign_jobs?status=eq.pending&next_run_at=lte.${encodeURIComponent(now)}&limit=10`
  );

  const results = [];
  for (const job of jobs || []) {
    const res = await processCampaignBatch(job.organization_id, job.campaign_id);
    await supabaseAdminFetch(`campaign_jobs?id=eq.${encodeURIComponent(job.id)}`, {
      method: "PATCH",
      body: JSON.stringify({
        status: res.status === "completed" ? "completed" : "pending",
        attempts: job.attempts + 1,
        updated_at: new Date().toISOString(),
      }),
    });
    results.push({ jobId: job.id, ...res });
  }

  return NextResponse.json({ ok: true, processed: results.length, results });
}

export async function GET(req: NextRequest) {
  return runWorker(req);
}

export async function POST(req: NextRequest) {
  return runWorker(req);
}
