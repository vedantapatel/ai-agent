import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth";
import { appendAuditLog, getWorkspace, saveWorkspace } from "@/lib/store";
import { CustomerRecord, LeadStatus } from "@/lib/types";

const LEAD_STATUSES: [LeadStatus, ...LeadStatus[]] = [
  "New",
  "Contacted",
  "Interested",
  "Not Interested",
  "Follow-up Required",
  "Converted",
  "Lost",
  "Opted Out",
];

const createCustomerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(6).max(30),
  email: z.string().email().max(150).optional().or(z.literal("")),
  location: z.string().max(120).optional(),
  tags: z.array(z.string().max(50)).max(20).optional(),
  productInterests: z.array(z.string().max(80)).max(20).optional(),
  serviceRequirements: z.string().max(500).optional(),
  leadStatus: z.enum(LEAD_STATUSES).optional(),
  marketingConsent: z.boolean().optional(),
  consentSource: z.string().max(100).optional(),
  preferredLanguage: z.string().max(40).optional(),
  assignedTo: z.string().max(80).optional(),
  notes: z.string().max(1000).optional(),
});

const bulkImportSchema = z.object({
  action: z.literal("import"),
  rows: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        phone: z.string().trim().min(6).max(30),
        email: z.string().max(150).optional(),
        location: z.string().max(120).optional(),
        preferredLanguage: z.string().max(40).optional(),
        productInterests: z.array(z.string().max(80)).optional(),
      })
    )
    .min(1)
    .max(500),
});

const updateCustomerSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(120).optional(),
  phone: z.string().trim().min(6).max(30).optional(),
  email: z.string().max(150).optional(),
  location: z.string().max(120).optional(),
  tags: z.array(z.string().max(50)).max(20).optional(),
  productInterests: z.array(z.string().max(80)).max(20).optional(),
  serviceRequirements: z.string().max(500).optional(),
  leadStatus: z.enum(LEAD_STATUSES).optional(),
  marketingConsent: z.boolean().optional(),
  consentSource: z.string().max(100).optional(),
  preferredLanguage: z.string().max(40).optional(),
  assignedTo: z.string().max(80).optional(),
  notes: z.string().max(1000).optional(),
});

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ws = getWorkspace(user.id);
  const all = ws.customers || [];

  const q = req.nextUrl.searchParams.get("q")?.trim().toLowerCase() || "";
  const status = req.nextUrl.searchParams.get("status") || "";
  const consent = req.nextUrl.searchParams.get("consent") || "";

  const filtered = all.filter((c) => {
    if (status && status !== "All" && c.leadStatus !== status) return false;
    if (consent === "consented" && !c.marketingConsent) return false;
    if (consent === "no_consent" && c.marketingConsent) return false;
    if (q) {
      const hay = [
        c.name,
        c.phone,
        c.email || "",
        c.location || "",
        ...c.tags,
        ...c.productInterests,
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return NextResponse.json({
    customers: filtered,
    totalCount: all.length,
    consentedCount: all.filter((c) => c.marketingConsent && c.leadStatus !== "Opted Out").length,
    interestedCount: all.filter((c) => c.leadStatus === "Interested").length,
  });
}

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const ws = getWorkspace(user.id);
  if (!ws.customers) ws.customers = [];

  // Bulk CSV import: NEVER assume imported phone numbers have WhatsApp marketing consent
  if (body && typeof body === "object" && (body as { action?: string }).action === "import") {
    const parsedBulk = bulkImportSchema.safeParse(body);
    if (!parsedBulk.success) {
      return NextResponse.json({ error: "Invalid CSV import payload" }, { status: 400 });
    }

    const now = new Date().toISOString();
    let added = 0;
    for (const row of parsedBulk.data.rows) {
      const normalizedPhone = row.phone.replace(/\s+/g, "");
      if (ws.customers.some((c) => c.phone === normalizedPhone)) continue;
      ws.customers.unshift({
        id: "cust-" + crypto.randomUUID().slice(0, 8),
        name: row.name,
        phone: normalizedPhone,
        email: row.email || undefined,
        location: row.location || undefined,
        tags: ["CSV Import"],
        productInterests: row.productInterests || [],
        leadStatus: "New",
        marketingConsent: false, // Enforced: imported numbers never assumed consented
        preferredLanguage: row.preferredLanguage || "Hinglish",
        createdAt: now,
        updatedAt: now,
      });
      added++;
    }

    saveWorkspace(user.id, ws);
    appendAuditLog(user.id, {
      actorId: user.id,
      action: "customers_imported",
      resourceType: "customer",
      metadata: { added, totalRows: parsedBulk.data.rows.length },
    });

    return NextResponse.json({ added, customers: ws.customers }, { status: 201 });
  }

  const parsed = createCustomerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0]?.message || "Invalid customer data" },
      { status: 400 }
    );
  }

  const normalizedPhone = parsed.data.phone.replace(/\s+/g, "");
  if (ws.customers.some((c) => c.phone === normalizedPhone)) {
    return NextResponse.json(
      { error: "A customer with this phone number already exists." },
      { status: 409 }
    );
  }

  const now = new Date().toISOString();
  const hasConsent = Boolean(parsed.data.marketingConsent);
  const record: CustomerRecord = {
    id: "cust-" + crypto.randomUUID().slice(0, 8),
    name: parsed.data.name,
    phone: normalizedPhone,
    email: parsed.data.email || undefined,
    location: parsed.data.location || undefined,
    tags: parsed.data.tags || [],
    productInterests: parsed.data.productInterests || [],
    serviceRequirements: parsed.data.serviceRequirements || undefined,
    leadStatus: parsed.data.leadStatus || "New",
    marketingConsent: hasConsent,
    consentSource: hasConsent ? parsed.data.consentSource || "Manual Entry" : undefined,
    consentTimestamp: hasConsent ? now : undefined,
    preferredLanguage: parsed.data.preferredLanguage || "Hinglish",
    assignedTo: parsed.data.assignedTo || undefined,
    notes: parsed.data.notes || undefined,
    createdAt: now,
    updatedAt: now,
  };

  ws.customers.unshift(record);
  saveWorkspace(user.id, ws);
  appendAuditLog(user.id, {
    actorId: user.id,
    action: "customer_created",
    resourceType: "customer",
    resourceId: record.id,
    metadata: { name: record.name, marketingConsent: record.marketingConsent },
  });

  return NextResponse.json({ customer: record }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = updateCustomerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }

  const ws = getWorkspace(user.id);
  const idx = (ws.customers || []).findIndex((c) => c.id === parsed.data.id);
  if (idx === -1) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  const current = ws.customers![idx];
  const now = new Date().toISOString();
  const nextConsent =
    parsed.data.leadStatus === "Opted Out"
      ? false
      : parsed.data.marketingConsent ?? current.marketingConsent;

  const updated: CustomerRecord = {
    ...current,
    ...parsed.data,
    marketingConsent: nextConsent,
    consentTimestamp:
      nextConsent && !current.marketingConsent ? now : current.consentTimestamp,
    updatedAt: now,
  };

  ws.customers![idx] = updated;
  saveWorkspace(user.id, ws);
  appendAuditLog(user.id, {
    actorId: user.id,
    action: "customer_updated",
    resourceType: "customer",
    resourceId: updated.id,
    metadata: { leadStatus: updated.leadStatus, marketingConsent: updated.marketingConsent },
  });

  return NextResponse.json({ customer: updated });
}

export async function DELETE(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Customer id required" }, { status: 400 });
  }

  const ws = getWorkspace(user.id);
  const before = (ws.customers || []).length;
  ws.customers = (ws.customers || []).filter((c) => c.id !== id);
  if (ws.customers.length === before) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  saveWorkspace(user.id, ws);
  appendAuditLog(user.id, {
    actorId: user.id,
    action: "customer_deleted",
    resourceType: "customer",
    resourceId: id,
  });

  return NextResponse.json({ ok: true });
}
