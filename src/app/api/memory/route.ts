import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth";
import { getWorkspace, saveWorkspace } from "@/lib/store";
import { AgentInstructionsConfig, AgentMemoryRecord } from "@/lib/types";

function getDefaultInstructions(ownerName: string): AgentInstructionsConfig {
  const base = `You are the AI Employee for ${ownerName}'s business (Umiya Airconditioner).\nSpeak politely with customers in Hinglish, Hindi, or English.\nAlways use the official Knowledge Base and Product Pricing for prices.\nNever invent product specifications or prices.\nIf you cannot answer a question, ask a human employee for assistance.`;
  return {
    employeeName: "UmiyaVoice AI Employee",
    businessName: "Umiya Airconditioner",
    employeeRole: "Customer Support & Sales Assistant",
    tone: "Polite, helpful, Hinglish",
    workingHours: "09:00 AM - 07:00 PM",
    systemInstructions: base,
    versions: [
      {
        version: 1,
        systemInstructions: base,
        createdAt: new Date().toISOString(),
      },
    ],
  };
}

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ws = getWorkspace(user.id);
  if (!ws.agentInstructions) {
    ws.agentInstructions = getDefaultInstructions(user.name);
    saveWorkspace(user.id, ws);
  }

  const q = req.nextUrl.searchParams.get("q")?.trim().toLowerCase() || "";
  const category = req.nextUrl.searchParams.get("category") || "all";

  const memories = (ws.agentMemory || []).filter((m) => {
    if (category !== "all" && m.category !== category) return false;
    if (q) {
      return (
        m.title.toLowerCase().includes(q) ||
        m.content.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return NextResponse.json({
    instructions: ws.agentInstructions,
    memories,
  });
}

const postSchema = z.object({
  type: z.enum(["instructions", "restore_version", "memory"]),
  employeeName: z.string().max(100).optional(),
  businessName: z.string().max(120).optional(),
  employeeRole: z.string().max(120).optional(),
  tone: z.string().max(100).optional(),
  workingHours: z.string().max(100).optional(),
  systemInstructions: z.string().max(6000).optional(),
  version: z.number().int().optional(),
  category: z.enum(["business", "customer", "conversation", "agent"]).optional(),
  title: z.string().max(150).optional(),
  content: z.string().max(2000).optional(),
  source: z.string().max(80).optional(),
});

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = postSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid memory payload" }, { status: 400 });
  }

  const ws = getWorkspace(user.id);
  if (!ws.agentInstructions) {
    ws.agentInstructions = getDefaultInstructions(user.name);
  }

  if (parsed.data.type === "instructions") {
    const cfg = ws.agentInstructions;
    if (parsed.data.employeeName) cfg.employeeName = parsed.data.employeeName;
    if (parsed.data.businessName) cfg.businessName = parsed.data.businessName;
    if (parsed.data.employeeRole) cfg.employeeRole = parsed.data.employeeRole;
    if (parsed.data.tone) cfg.tone = parsed.data.tone;
    if (parsed.data.workingHours) cfg.workingHours = parsed.data.workingHours;
    if (
      parsed.data.systemInstructions &&
      parsed.data.systemInstructions !== cfg.systemInstructions
    ) {
      cfg.systemInstructions = parsed.data.systemInstructions;
      const nextVer = (cfg.versions[0]?.version || 0) + 1;
      cfg.versions.unshift({
        version: nextVer,
        systemInstructions: cfg.systemInstructions,
        createdAt: new Date().toISOString(),
      });
    }
    saveWorkspace(user.id, ws);
    return NextResponse.json({ instructions: cfg });
  }

  if (parsed.data.type === "restore_version" && parsed.data.version) {
    const found = ws.agentInstructions.versions.find(
      (v) => v.version === parsed.data.version
    );
    if (!found) {
      return NextResponse.json({ error: "Version not found" }, { status: 404 });
    }
    ws.agentInstructions.systemInstructions = found.systemInstructions;
    saveWorkspace(user.id, ws);
    return NextResponse.json({ instructions: ws.agentInstructions });
  }

  if (!parsed.data.title || !parsed.data.content) {
    return NextResponse.json(
      { error: "Title and content are required" },
      { status: 400 }
    );
  }

  if (!ws.agentMemory) ws.agentMemory = [];
  const now = new Date().toISOString();
  const mem: AgentMemoryRecord = {
    id: "mem-" + crypto.randomUUID().slice(0, 8),
    category: parsed.data.category || "business",
    title: parsed.data.title,
    content: parsed.data.content,
    source: parsed.data.source || "Owner",
    createdAt: now,
    updatedAt: now,
  };
  ws.agentMemory.unshift(mem);
  saveWorkspace(user.id, ws);
  return NextResponse.json({ memory: mem }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Memory id required" }, { status: 400 });

  const ws = getWorkspace(user.id);
  ws.agentMemory = (ws.agentMemory || []).filter((m) => m.id !== id);
  saveWorkspace(user.id, ws);
  return NextResponse.json({ ok: true });
}
