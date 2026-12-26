import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp, getCurrentUser, verifyCsrfOrigin } from "@/lib/auth";
import { GeminiServiceError, runAgentQuery } from "@/lib/gemini";
import { checkRateLimit } from "@/lib/rate-limit";
import { getWorkspace, saveWorkspace } from "@/lib/store";
import { ChatMessage } from "@/lib/types";

const agentSchema = z.object({
  message: z.string().trim().min(1).max(2000),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const ws = getWorkspace(user.id);
  const connected = ws.integrations.filter((i) => i.connected).map((i) => i.id);
  return NextResponse.json({
    messages: ws.chatHistory,
    connectedApps: connected,
    accountName: user.name,
    isDemo: user.id === "user-demo-1",
  });
}

export async function POST(req: NextRequest) {
  const requestId = "req-" + crypto.randomUUID().slice(0, 12);

  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json(
      { error: "Invalid request origin", requestId },
      { status: 403 }
    );
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Unauthorized", requestId },
      { status: 401 }
    );
  }

  const rl = checkRateLimit(`agent:${user.id}:${getClientIp(req)}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a moment.", requestId },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = agentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Message is required (max 2000 chars)", requestId },
      { status: 400 }
    );
  }

  const ws = getWorkspace(user.id);
  const connected = ws.integrations.filter((i) => i.connected).map((i) => i.id);
  const nowStr = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const userMsg: ChatMessage = {
    id: "msg-" + crypto.randomUUID(),
    role: "user",
    content: parsed.data.message,
    timestamp: nowStr,
  };

  try {
    const reply = await runAgentQuery({
      query: parsed.data.message,
      history: ws.chatHistory,
      briefing: ws.briefings[0],
      connectedApps: connected,
      ownerName: user.name,
      userId: user.id,
      requestId,
    });

    const assistantMsg: ChatMessage = {
      id: "msg-" + crypto.randomUUID(),
      role: "assistant",
      content: reply.content,
      refs: reply.refs,
      suggestions: reply.suggestions,
      executedTools: reply.executedTools,
      pendingApproval: reply.pendingApproval,
      requestId,
      timestamp: nowStr,
    };

    ws.chatHistory.push(userMsg, assistantMsg);
    if (ws.chatHistory.length > 60) {
      ws.chatHistory = ws.chatHistory.slice(-60);
    }
    saveWorkspace(user.id, ws);

    return NextResponse.json({
      userMessage: userMsg,
      assistantMessage: assistantMsg,
      executedTools: reply.executedTools,
      mode: reply.mode,
      requestId,
    });
  } catch (err) {
    if (err instanceof GeminiServiceError) {
      return NextResponse.json(
        {
          error: err.message,
          requestId: err.requestId,
          finishReason: err.finishReason,
        },
        { status: err.status }
      );
    }
    console.error("[Agent Route Unexpected Error]", { requestId, err });
    return NextResponse.json(
      {
        error: "Unexpected server error while contacting AI Employee.",
        requestId,
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const ws = getWorkspace(user.id);
  ws.chatHistory = ws.chatHistory.slice(0, 1);
  saveWorkspace(user.id, ws);
  return NextResponse.json({ messages: ws.chatHistory });
}
