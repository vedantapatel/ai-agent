import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth";
import { appendAuditLog, getWorkspace, saveWorkspace } from "@/lib/store";
import { isSupabaseAdminConfigured, supabaseAdminFetch } from "@/lib/supabase-server";
import { parseCsvContacts } from "@/lib/importers/csv";
import { parseXlsxContacts } from "@/lib/importers/xlsx";
import { parsePdfContacts } from "@/lib/importers/pdf";
import { normalizePhoneE164 } from "@/lib/importers/phone";

const MAX_FILE_BYTES = 10 * 1024 * 1024;

export interface ParsedContactPreview {
  name: string;
  phone: string;
  e164: string | null;
  email: string;
  sourceRow: number;
  status: "valid" | "duplicate" | "invalid";
  consentStatus: "unknown";
}

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const contentType = req.headers.get("content-type") || "";
  const ws = getWorkspace(user.id);
  const existingPhones = new Set(
    (ws.customers || []).map((c) => c.phone.replace(/[^\d]/g, ""))
  );

  // Confirm corrected contacts JSON
  if (contentType.includes("application/json")) {
    const body = (await req.json().catch(() => null)) as {
      fileName?: string;
      fileType?: string;
      fileSize?: number;
      contacts?: Array<{ name: string; phone: string; email?: string }>;
    } | null;

    if (!body?.contacts || !Array.isArray(body.contacts)) {
      return NextResponse.json({ error: "Invalid contacts payload" }, { status: 400 });
    }

    let imported = 0;
    let duplicates = 0;
    let invalid = 0;
    const now = new Date().toISOString();
    if (!ws.customers) ws.customers = [];

    for (const c of body.contacts) {
      const norm = normalizePhoneE164(c.phone);
      if (!norm.valid || !norm.e164 || !norm.digits) {
        invalid++;
        continue;
      }
      if (existingPhones.has(norm.digits)) {
        duplicates++;
        continue;
      }
      existingPhones.add(norm.digits);
      ws.customers.unshift({
        id: "cust-" + crypto.randomUUID().slice(0, 8),
        name: (c.name || norm.e164).trim().slice(0, 120),
        phone: norm.e164,
        email: (c.email || "").trim().slice(0, 160),
        leadStatus: "New",
        marketingConsent: false,
        preferredLanguage: "English",
        productInterests: [],
        notes: `Imported from ${body.fileName || "upload"} (consent: unknown)`,
        tags: ["imported"],
        lastConversationAt: now,
        createdAt: now,
        updatedAt: now,
      });
      imported++;

      if (isSupabaseAdminConfigured()) {
        await supabaseAdminFetch("customer_consents?on_conflict=organization_id,phone_number", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates" },
          body: JSON.stringify({
            organization_id: user.id,
            phone_number: norm.e164,
            marketing_consent: "unknown",
            utility_consent: "unknown",
            consent_source: `import:${body.fileName || "upload"}`,
            updated_at: now,
          }),
        });
      }
    }

    saveWorkspace(user.id, ws);
    appendAuditLog(user.id, {
      actorId: user.id,
      action: "contacts_imported",
      resourceType: "customer",
      resourceId: body.fileName || "manual",
      metadata: { imported, duplicates, invalid },
    });

    if (isSupabaseAdminConfigured()) {
      await supabaseAdminFetch("imported_files", {
        method: "POST",
        body: JSON.stringify({
          organization_id: user.id,
          file_name: body.fileName || "import",
          file_type: body.fileType || "unknown",
          file_size: body.fileSize || 0,
          total_rows: body.contacts.length,
          valid_rows: imported,
          duplicate_rows: duplicates,
          invalid_rows: invalid,
        }),
      });
    }

    return NextResponse.json({
      ok: true,
      imported,
      duplicates,
      invalid,
    });
  }

  // Multipart file upload for preview
  const formData = await req.formData().catch(() => null);
  const file = formData?.get("file") as File | null;
  if (!file) {
    return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
  }
  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: "File too large. Maximum allowed size is 10 MB." },
      { status: 400 }
    );
  }

  const lowerName = file.name.toLowerCase();
  let rawRows: Array<{ name?: string; phone?: string; email?: string; sourceRow: number }> = [];

  if (lowerName.endsWith(".csv")) {
    const text = await file.text();
    rawRows = parseCsvContacts(text).rows;
  } else if (lowerName.endsWith(".xlsx")) {
    const buf = await file.arrayBuffer();
    rawRows = (await parseXlsxContacts(buf)).rows;
  } else if (lowerName.endsWith(".pdf")) {
    const buf = await file.arrayBuffer();
    const pdfRes = await parsePdfContacts(buf);
    if (pdfRes.isScannedOrUnreadable) {
      return NextResponse.json(
        {
          error:
            "This PDF appears to be scanned or image-based. Text extraction is unavailable—please upload a text-based PDF, CSV, or XLSX.",
        },
        { status: 422 }
      );
    }
    rawRows = pdfRes.rows;
  } else {
    return NextResponse.json(
      { error: "Unsupported file type. Upload .csv, .xlsx, or .pdf." },
      { status: 400 }
    );
  }

  const seenInFile = new Set<string>();
  const preview: ParsedContactPreview[] = rawRows.map((r) => {
    const norm = normalizePhoneE164(r.phone || "");
    let status: ParsedContactPreview["status"] = "valid";
    if (!norm.valid || !norm.digits) {
      status = "invalid";
    } else if (existingPhones.has(norm.digits) || seenInFile.has(norm.digits)) {
      status = "duplicate";
    } else {
      seenInFile.add(norm.digits);
    }
    return {
      name: (r.name || "").trim(),
      phone: (r.phone || "").trim(),
      e164: norm.e164,
      email: (r.email || "").trim(),
      sourceRow: r.sourceRow,
      status,
      consentStatus: "unknown",
    };
  });

  return NextResponse.json({
    ok: true,
    fileName: file.name,
    fileSize: file.size,
    total: preview.length,
    validCount: preview.filter((p) => p.status === "valid").length,
    duplicateCount: preview.filter((p) => p.status === "duplicate").length,
    invalidCount: preview.filter((p) => p.status === "invalid").length,
    preview,
  });
}
