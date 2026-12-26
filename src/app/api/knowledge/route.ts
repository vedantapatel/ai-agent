import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth";
import { env } from "@/lib/env";
import { appendAuditLog, getWorkspace, saveWorkspace } from "@/lib/store";
import { KnowledgeDocumentRecord } from "@/lib/types";

async function generateEmbedding(text: string): Promise<number[] | undefined> {
  if (!env.geminiApiKey) return undefined;
  try {
    const model = env.geminiEmbeddingModel || "gemini-embedding-001";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:embedContent?key=${encodeURIComponent(env.geminiApiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: `models/${model}`,
        content: { parts: [{ text }] },
        outputDimensionality: 768,
      }),
    });
    if (!res.ok) return undefined;
    const data = (await res.json()) as { embedding?: { values?: number[] } };
    return data.embedding?.values;
  } catch {
    return undefined;
  }
}

function cosineSim(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

function chunkText(text: string, maxLen = 700): string[] {
  const clean = text.replace(/\r\n/g, "\n").trim();
  if (!clean) return [];
  const parts: string[] = [];
  let start = 0;
  while (start < clean.length) {
    parts.push(clean.slice(start, start + maxLen));
    start += maxLen;
  }
  return parts;
}

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ws = getWorkspace(user.id);
  const docs = ws.knowledgeDocuments || [];
  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  const category = req.nextUrl.searchParams.get("category") || "All";

  const filtered = docs.filter((d) => {
    if (category !== "All" && d.category !== category) return false;
    if (q) {
      const hay = (d.title + " " + d.fileName + " " + d.chunks.map((c) => c.content).join(" ")).toLowerCase();
      if (!hay.includes(q.toLowerCase())) return false;
    }
    return true;
  });

  return NextResponse.json({
    documents: filtered.map((d) => ({
      id: d.id,
      title: d.title,
      category: d.category,
      fileName: d.fileName,
      fileType: d.fileType,
      status: d.status,
      errorMessage: d.errorMessage,
      chunkCount: d.chunks.length,
      hasEmbeddings: d.chunks.some((c) => Array.isArray(c.embedding)),
      createdAt: d.createdAt,
    })),
    embeddingModel: env.geminiEmbeddingModel,
    hasGeminiKey: Boolean(env.geminiApiKey),
  });
}

const uploadSchema = z.object({
  action: z.enum(["upload", "search"]).optional(),
  title: z.string().trim().min(1).max(150).optional(),
  category: z.string().max(60).optional(),
  fileName: z.string().max(150).optional(),
  fileType: z.string().max(40).optional(),
  content: z.string().min(1).max(200_000).optional(),
  query: z.string().min(1).max(500).optional(),
});

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = uploadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid knowledge payload" }, { status: 400 });
  }

  const ws = getWorkspace(user.id);
  if (!ws.knowledgeDocuments) ws.knowledgeDocuments = [];

  if (parsed.data.action === "search" && parsed.data.query) {
    const qEmb = await generateEmbedding(parsed.data.query);
    const qLower = parsed.data.query.toLowerCase();
    const matches: Array<{
      documentTitle: string;
      content: string;
      score: number;
    }> = [];

    for (const doc of ws.knowledgeDocuments) {
      for (const ch of doc.chunks) {
        let score = 0;
        if (qEmb && ch.embedding) {
          score = cosineSim(qEmb, ch.embedding);
        } else if (ch.content.toLowerCase().includes(qLower)) {
          score = 0.85;
        }
        if (score > 0.25) {
          matches.push({
            documentTitle: doc.title,
            content: ch.content,
            score: Number(score.toFixed(3)),
          });
        }
      }
    }

    matches.sort((a, b) => b.score - a.score);
    return NextResponse.json({ matches: matches.slice(0, 6) });
  }

  if (!parsed.data.title || !parsed.data.content) {
    return NextResponse.json(
      { error: "Title and document content are required" },
      { status: 400 }
    );
  }

  const textChunks = chunkText(parsed.data.content);
  const chunksWithEmb = [];
  for (const text of textChunks.slice(0, 40)) {
    const embedding = await generateEmbedding(text);
    chunksWithEmb.push({
      id: "chk-" + crypto.randomUUID().slice(0, 8),
      content: text,
      embedding,
    });
  }

  const doc: KnowledgeDocumentRecord = {
    id: "doc-" + crypto.randomUUID().slice(0, 8),
    title: parsed.data.title,
    category: parsed.data.category || "Product Catalogue",
    fileName: parsed.data.fileName || "document.txt",
    fileType: parsed.data.fileType || "TXT",
    status: "ready",
    chunks: chunksWithEmb,
    createdAt: new Date().toISOString(),
  };

  ws.knowledgeDocuments.unshift(doc);
  saveWorkspace(user.id, ws);
  appendAuditLog(user.id, {
    actorId: user.id,
    action: "knowledge_document_uploaded",
    resourceType: "knowledge_document",
    resourceId: doc.id,
  });

  return NextResponse.json(
    {
      document: {
        id: doc.id,
        title: doc.title,
        category: doc.category,
        chunkCount: doc.chunks.length,
        status: doc.status,
      },
    },
    { status: 201 }
  );
}

export async function DELETE(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Document id required" }, { status: 400 });

  const ws = getWorkspace(user.id);
  ws.knowledgeDocuments = (ws.knowledgeDocuments || []).filter((d) => d.id !== id);
  saveWorkspace(user.id, ws);
  return NextResponse.json({ ok: true });
}
