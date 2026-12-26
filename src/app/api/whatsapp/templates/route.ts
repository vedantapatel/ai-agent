import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth";
import { getWorkspace } from "@/lib/store";
import { fetchAndSyncApprovedTemplates } from "@/lib/whatsapp";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ws = getWorkspace(user.id);
  return NextResponse.json({
    templates: ws.whatsappTemplates || [],
  });
}

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const res = await fetchAndSyncApprovedTemplates(user.id);
  if (!res.ok) {
    return NextResponse.json(
      {
        ok: false,
        templates: res.templates,
        error: res.error,
        missing: res.missing,
      },
      { status: 400 }
    );
  }
  return NextResponse.json({ ok: true, templates: res.templates });
}
