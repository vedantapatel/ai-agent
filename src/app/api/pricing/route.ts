import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth";
import { getWorkspace, saveWorkspace } from "@/lib/store";
import { ProductRecord } from "@/lib/types";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ws = getWorkspace(user.id);
  const q = req.nextUrl.searchParams.get("q")?.trim().toLowerCase() || "";
  const avail = req.nextUrl.searchParams.get("available") || "all";

  const products = (ws.products || []).filter((p) => {
    if (avail === "yes" && !p.available) return false;
    if (avail === "no" && p.available) return false;
    if (q) {
      const hay = `${p.name} ${p.model} ${p.capacity} ${p.description}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return NextResponse.json({ products });
}

const productSchema = z.object({
  name: z.string().trim().min(1).max(150),
  model: z.string().trim().min(1).max(120),
  capacity: z.string().max(80).optional(),
  description: z.string().max(500).optional(),
  sellingPrice: z.number().min(0),
  serviceCharges: z.number().min(0),
  installationCharges: z.number().min(0),
  discountRules: z.string().max(250).optional(),
  available: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = productSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid product data" }, { status: 400 });
  }

  const ws = getWorkspace(user.id);
  if (!ws.products) ws.products = [];

  const product: ProductRecord = {
    id: "prod-" + crypto.randomUUID().slice(0, 8),
    name: parsed.data.name,
    model: parsed.data.model,
    capacity: parsed.data.capacity || "",
    description: parsed.data.description || "",
    sellingPrice: parsed.data.sellingPrice,
    serviceCharges: parsed.data.serviceCharges,
    installationCharges: parsed.data.installationCharges,
    discountRules: parsed.data.discountRules || "",
    available: parsed.data.available ?? true,
    updatedAt: new Date().toISOString(),
  };

  ws.products.unshift(product);
  saveWorkspace(user.id, ws);
  return NextResponse.json({ product }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as
    | (Partial<ProductRecord> & { id?: string })
    | null;
  if (!body?.id) return NextResponse.json({ error: "Product id required" }, { status: 400 });

  const ws = getWorkspace(user.id);
  const idx = (ws.products || []).findIndex((p) => p.id === body.id);
  if (idx === -1) return NextResponse.json({ error: "Product not found" }, { status: 404 });

  ws.products![idx] = {
    ...ws.products![idx],
    ...body,
    id: ws.products![idx].id,
    updatedAt: new Date().toISOString(),
  };
  saveWorkspace(user.id, ws);
  return NextResponse.json({ product: ws.products![idx] });
}

export async function DELETE(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Product id required" }, { status: 400 });

  const ws = getWorkspace(user.id);
  ws.products = (ws.products || []).filter((p) => p.id !== id);
  saveWorkspace(user.id, ws);
  return NextResponse.json({ ok: true });
}
