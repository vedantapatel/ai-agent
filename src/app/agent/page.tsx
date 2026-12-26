"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  Send,
  RotateCcw,
  AlertTriangle,
  Wrench,
  CheckCircle2,
  XCircle,
  MessageCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AppPill } from "@/components/AppBadge";
import { ChatMessage, IntegrationId } from "@/lib/types";

function renderSimpleMarkdown(text: string) {
  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];
  let tableRows: string[][] = [];

  const flushTable = (keyPrefix: string) => {
    if (tableRows.length < 2) {
      tableRows.forEach((r, idx) =>
        elements.push(
          <p key={`${keyPrefix}-p-${idx}`} className="text-sm">
            {r.join(" | ")}
          </p>
        )
      );
      tableRows = [];
      return;
    }
    const headers = tableRows[0];
    const bodyRows = tableRows.slice(2);
    elements.push(
      <div
        key={`${keyPrefix}-table`}
        className="overflow-x-auto my-3 rounded-xl border border-slate-200 dark:border-slate-700"
      >
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 dark:bg-slate-800/80">
            <tr>
              {headers.map((h, i) => (
                <th key={i} className="px-3 py-2 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {bodyRows.map((row, rIdx) => (
              <tr key={rIdx}>
                {row.map((cell, cIdx) => (
                  <td key={cIdx} className="px-3 py-2">
                    {formatInline(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
    tableRows = [];
  };

  const formatInline = (str: string) => {
    const parts = str.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return (
          <strong key={i} className="font-semibold text-slate-900 dark:text-white">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      const cells = trimmed
        .slice(1, -1)
        .split("|")
        .map((c) => c.trim());
      tableRows.push(cells);
      return;
    } else if (tableRows.length > 0) {
      flushTable(`t-${idx}`);
    }

    if (trimmed.startsWith("### ")) {
      elements.push(
        <h4 key={idx} className="font-bold text-sm mt-2 mb-1">
          {trimmed.slice(4)}
        </h4>
      );
    } else if (trimmed.startsWith("- ")) {
      elements.push(
        <li key={idx} className="ml-4 list-disc text-sm my-0.5">
          {formatInline(trimmed.slice(2))}
        </li>
      );
    } else if (trimmed.startsWith("> ")) {
      elements.push(
        <blockquote
          key={idx}
          className="border-l-2 border-purple-500 pl-3 text-sm text-slate-600 dark:text-slate-300 my-1"
        >
          {formatInline(trimmed.slice(2))}
        </blockquote>
      );
    } else if (trimmed === "") {
      elements.push(<div key={idx} className="h-2" />);
    } else {
      elements.push(
        <p key={idx} className="text-sm leading-relaxed">
          {formatInline(trimmed)}
        </p>
      );
    }
  });

  if (tableRows.length > 0) {
    flushTable("t-end");
  }

  return elements;
}

export default function AgentPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [connectedApps, setConnectedApps] = useState<IntegrationId[]>([]);
  const [accountName, setAccountName] = useState<string>("Arvind Patel");
  const [isDemo, setIsDemo] = useState<boolean>(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState<{
    message: string;
    requestId?: string;
  } | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch("/api/agent")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setMessages(data.messages || []);
          setConnectedApps(data.connectedApps || []);
          if (data.accountName) setAccountName(data.accountName);
          setIsDemo(Boolean(data.isDemo));
        }
      });
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const sendMessage = async (textToSend?: string) => {
    const content = (textToSend ?? input).trim();
    if (!content || sending) return;
    if (!textToSend) setInput("");
    setErrorBanner(null);
    setSending(true);

    const tempId = "temp-" + Date.now();
    setMessages((prev) => [
      ...prev,
      {
        id: tempId,
        role: "user",
        content,
        timestamp: "now",
      },
    ]);

    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: content }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.assistantMessage) {
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== tempId),
          data.userMessage,
          data.assistantMessage,
        ]);
      } else {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setErrorBanner({
          message:
            data?.error || `Request failed with status ${res.status}.`,
          requestId: data?.requestId,
        });
      }
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setErrorBanner({
        message: "Network error while contacting AI Employee.",
      });
    } finally {
      setSending(false);
    }
  };

  const resetChat = async () => {
    const res = await fetch("/api/agent", { method: "DELETE" });
    if (res.ok) {
      const data = await res.json();
      setMessages(data.messages || []);
    }
  };

  const handleWhatsAppApproval = async (
    msgId: string,
    approvalId: string,
    action: "approve" | "cancel"
  ) => {
    setApprovingId(approvalId);
    try {
      if (action === "cancel") {
        const res = await fetch(
          `/api/whatsapp/send?approvalId=${encodeURIComponent(approvalId)}`,
          { method: "DELETE" }
        );
        if (res.ok) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === msgId && m.pendingApproval
                ? {
                    ...m,
                    pendingApproval: {
                      ...m.pendingApproval,
                      status: "rejected",
                    },
                  }
                : m
            )
          );
        }
        return;
      }

      const res = await fetch("/api/whatsapp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approvalId }),
      });
      const data = await res.json().catch(() => null);
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== msgId || !m.pendingApproval) return m;
          if (res.ok && data?.ok) {
            return {
              ...m,
              pendingApproval: {
                ...m.pendingApproval,
                status: "sent",
                metaMessageId: data.metaMessageId,
              },
            };
          }
          return {
            ...m,
            pendingApproval: {
              ...m.pendingApproval,
              status: "failed",
              errorMessage: data?.error || "WhatsApp send failed",
            },
          };
        })
      );
    } finally {
      setApprovingId(null);
    }
  };

  return (
    <AppShell title="AI Agent">
      <div className="h-[calc(100vh-8.5rem)] flex flex-col rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
        {/* Agent Top Bar */}
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl gradient-brand text-white flex items-center justify-center shadow-sm">
              <Sparkles size={18} />
            </div>
            <div>
              <h2 className="font-semibold text-sm">
                UmiyaVoice Intelligent Agent
              </h2>
              <p className="text-xs text-emerald-600 font-medium">
                ● Assigned to {accountName} ({isDemo ? "Demo" : "Main"}) •{" "}
                {connectedApps.length
                  ? `Connected to ${connectedApps
                      .map((a) => a[0].toUpperCase() + a.slice(1))
                      .join(" & ")}`
                  : "No channels connected yet"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={resetChat}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
          >
            <RotateCcw size={13} /> New Chat
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.role === "user" ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`max-w-3xl rounded-2xl px-4 py-3.5 ${
                  msg.role === "user"
                    ? "gradient-brand text-white shadow-md"
                    : "bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-200"
                }`}
              >
                {msg.role === "user" ? (
                  <p className="text-sm">{msg.content}</p>
                ) : (
                  <div>{renderSimpleMarkdown(msg.content)}</div>
                )}

                {msg.executedTools && msg.executedTools.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                      <Wrench size={11} /> Tools:
                    </span>
                    {msg.executedTools.map((t, i) => (
                      <span
                        key={`${t.name}-${i}`}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-mono ${
                          t.ok
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                            : "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                        }`}
                      >
                        {t.name} {t.ok ? "✓" : "✗"}
                      </span>
                    ))}
                  </div>
                )}

                {msg.pendingApproval && (
                  <div className="mt-3 p-3.5 rounded-xl bg-white dark:bg-slate-950 border border-emerald-200 dark:border-emerald-900/70 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                        <MessageCircle size={14} /> WhatsApp Outbound Approval
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800">
                        {msg.pendingApproval.status}
                      </span>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-1.5 text-slate-600 dark:text-slate-300">
                      <div>
                        <strong>Recipient:</strong>{" "}
                        {msg.pendingApproval.customerName} (
                        {msg.pendingApproval.phoneNumber})
                      </div>
                      <div>
                        <strong>Consent:</strong>{" "}
                        {msg.pendingApproval.marketingConsent
                          ? "Verified"
                          : "Unverified / Service"}
                      </div>
                      <div>
                        <strong>24h Window:</strong>{" "}
                        {msg.pendingApproval.within24hWindow
                          ? "Open (Free-form text)"
                          : `Closed (Template: ${
                              msg.pendingApproval.templateName || "hello_world"
                            })`}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 font-mono text-[11px]">
                      {msg.pendingApproval.messageBody}
                    </div>

                    {msg.pendingApproval.status === "pending" && (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={approvingId === msg.pendingApproval.id}
                          onClick={() =>
                            handleWhatsAppApproval(
                              msg.id,
                              msg.pendingApproval!.id,
                              "approve"
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60"
                        >
                          <CheckCircle2 size={13} />
                          {approvingId === msg.pendingApproval.id
                            ? "Sending via Meta API..."
                            : "Approve & Send"}
                        </button>
                        <button
                          type="button"
                          disabled={approvingId === msg.pendingApproval.id}
                          onClick={() =>
                            handleWhatsAppApproval(
                              msg.id,
                              msg.pendingApproval!.id,
                              "cancel"
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <XCircle size={13} /> Cancel
                        </button>
                      </div>
                    )}

                    {msg.pendingApproval.status === "sent" && (
                      <div className="text-emerald-600 font-medium">
                        ✓ Sent via Meta WhatsApp Cloud API (Message ID:{" "}
                        <code className="font-mono">
                          {msg.pendingApproval.metaMessageId}
                        </code>
                        )
                      </div>
                    )}

                    {msg.pendingApproval.status === "failed" && (
                      <div className="text-rose-600 font-medium">
                        ✗ Meta API Error: {msg.pendingApproval.errorMessage}
                      </div>
                    )}
                  </div>
                )}

                {msg.refs && msg.refs.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-slate-200/60 dark:border-slate-700/60 flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-medium text-slate-400">
                      Ref:
                    </span>
                    {msg.refs.map((r) => (
                      <AppPill key={r} id={r} />
                    ))}
                  </div>
                )}
              </div>

              {msg.role === "assistant" &&
                msg.suggestions &&
                msg.suggestions.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2.5">
                    {msg.suggestions.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => sendMessage(s)}
                        className="px-3 py-1.5 rounded-full text-xs font-medium bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800 hover:bg-purple-100 transition"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
            </div>
          ))}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Sparkles size={14} className="animate-spin text-purple-600" />
              UmiyaVoice Agent is thinking...
            </div>
          )}

          {errorBanner && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2.5">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">AI Employee Error</div>
                <p className="mt-0.5">{errorBanner.message}</p>
                {errorBanner.requestId && (
                  <p className="mt-1 font-mono text-[11px] opacity-80">
                    Request ID: {errorBanner.requestId}
                  </p>
                )}
              </div>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask AI Agent to check alerts, draft emails, or search chat logs..."
            className="flex-1 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="p-3 rounded-xl text-white gradient-brand shadow-md disabled:opacity-50 hover:opacity-95 transition"
            aria-label="Send message"
          >
            <Send size={18} />
          </button>
        </form>
      </div>
    </AppShell>
  );
}
