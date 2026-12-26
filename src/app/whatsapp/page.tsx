"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  MessageCircle,
  Search,
  Send,
  Bot,
  UserCheck,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  CustomerRecord,
  WhatsAppConversationRecord,
  WhatsAppMessageRecord,
  WhatsAppProcessingLogRecord,
} from "@/lib/types";

export default function WhatsAppInboxPage() {
  const [conversations, setConversations] = useState<WhatsAppConversationRecord[]>([]);
  const [messages, setMessages] = useState<WhatsAppMessageRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [globalAutoReply, setGlobalAutoReply] = useState<boolean | null>(null);
  const [autoReplyMeta, setAutoReplyMeta] = useState<{
    updatedBy: string;
    updatedAt: string;
    settingVersion: number;
  } | null>(null);
  const [togglingAutoReply, setTogglingAutoReply] = useState(false);
  const settingVersionRef = useRef(0);
  const [processingLogs, setProcessingLogs] = useState<WhatsAppProcessingLogRecord[]>([]);
  const [connection, setConnection] = useState<{
    connected: boolean;
    verifiedName?: string;
    displayPhoneNumber?: string;
    error?: string;
  } | null>(null);
  const [search, setSearch] = useState("");
  const [activePhone, setActivePhone] = useState<string>("");
  const [replyText, setReplyText] = useState("");
  const [templateName, setTemplateName] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  const loadInbox = useCallback(async () => {
    const res = await fetch(
      `/api/whatsapp/inbox?q=${encodeURIComponent(search)}`
    );
    if (res.ok) {
      const data = await res.json();
      setConversations(data.conversations || []);
      setMessages(data.messages || []);
      setCustomers(data.customers || []);
      const incomingVersion = Number(data.autoReplyMeta?.settingVersion || 0);
      if (!togglingAutoReply && incomingVersion >= settingVersionRef.current) {
        settingVersionRef.current = incomingVersion;
        setGlobalAutoReply(Boolean(data.globalAutoReply));
        if (data.autoReplyMeta) {
          setAutoReplyMeta(data.autoReplyMeta);
        }
      }
      setProcessingLogs(data.processingLogs || []);
      setConnection(data.connection || null);
      if (!activePhone && data.conversations?.length > 0) {
        setActivePhone(data.conversations[0].phoneNumber);
      }
    }
  }, [search, activePhone]);

  useEffect(() => {
    loadInbox();
    const timer = setInterval(loadInbox, 5000);
    return () => clearInterval(timer);
  }, [loadInbox]);

  const toggleGlobalAutoReply = async () => {
    if (togglingAutoReply || globalAutoReply === null) return;
    const next = !globalAutoReply;
    setTogglingAutoReply(true);
    setSendError("");
    try {
      const res = await fetch("/api/whatsapp/inbox", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ globalAutoReply: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSendError(data.error || "Failed to update Auto-Reply setting.");
        return;
      }
      if (data.autoReplyMeta) {
        settingVersionRef.current = Number(data.autoReplyMeta.settingVersion || 0);
        setAutoReplyMeta(data.autoReplyMeta);
      }
      setGlobalAutoReply(Boolean(data.globalAutoReply));
    } finally {
      setTogglingAutoReply(false);
    }
  };

  const activeConv = conversations.find((c) => c.phoneNumber === activePhone);
  const threadMessages = messages
    .filter((m) => m.phoneNumber === activePhone)
    .slice()
    .reverse();
  const matchedCustomer = customers.find(
    (c) => c.phone.replace(/[^\d]/g, "") === activePhone.replace(/[^\d]/g, "")
  );

  const toggleConversationMode = async (
    field: "aiEnabled" | "humanHandoff",
    value: boolean
  ) => {
    if (!activePhone) return;
    await fetch("/api/whatsapp/inbox", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phoneNumber: activePhone, [field]: value }),
    });
    await loadInbox();
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePhone || !replyText.trim()) return;
    setSending(true);
    setSendError("");
    try {
      const res = await fetch("/api/whatsapp/inbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneNumber: activePhone,
          message: replyText,
          templateName: templateName.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSendError(data.error || "Failed to send message");
      } else {
        setReplyText("");
        await loadInbox();
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <AppShell title="WhatsApp Inbox">
      {connection && (
        <div
          className={`mb-4 px-4 py-2.5 rounded-xl border text-xs flex items-center justify-between ${
            connection.connected
              ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300"
              : "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300"
          }`}
        >
          <span className="flex items-center gap-2 font-medium">
            {connection.connected ? (
              <CheckCircle2 size={15} />
            ) : (
              <AlertCircle size={15} />
            )}
            {connection.connected
              ? `Meta WhatsApp Connected: ${connection.verifiedName || "Verified"} (${connection.displayPhoneNumber || ""})`
              : `WhatsApp Cloud API Disconnected: ${connection.error}`}
          </span>
          <div className="flex items-center gap-3">
            {autoReplyMeta && (
              <span className="hidden md:inline text-[11px] opacity-80">
                Updated by {autoReplyMeta.updatedBy} (v{autoReplyMeta.settingVersion})
              </span>
            )}
            <button
              type="button"
              disabled={togglingAutoReply || globalAutoReply === null}
              onClick={toggleGlobalAutoReply}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-semibold border transition disabled:opacity-60 ${
                globalAutoReply
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700"
              }`}
            >
              <Bot size={13} />
              {togglingAutoReply
                ? "Saving..."
                : globalAutoReply === null
                ? "Loading..."
                : `Global AI Auto-Reply: ${globalAutoReply ? "ON" : "OFF"}`}
            </button>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-4 h-[calc(100vh-11rem)]">
        {/* Conversation List */}
        <div className="lg:col-span-3 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 flex flex-col overflow-hidden">
          <div className="p-3 border-b border-slate-100 dark:border-slate-800">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search conversations..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {conversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                <MessageCircle size={26} className="mx-auto mb-2 opacity-50" />
                No WhatsApp conversations yet. Incoming webhook messages or
                sent messages will appear here.
              </div>
            ) : (
              conversations.map((c) => (
                <button
                  key={c.phoneNumber}
                  type="button"
                  onClick={() => setActivePhone(c.phoneNumber)}
                  className={`w-full text-left p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition ${
                    activePhone === c.phoneNumber
                      ? "bg-purple-50/70 dark:bg-purple-950/30"
                      : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-xs truncate">
                      {c.customerName}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                        c.humanHandoff
                          ? "bg-amber-100 text-amber-700"
                          : c.aiEnabled
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {c.humanHandoff ? "Human" : c.aiEnabled ? "AI" : "Paused"}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                    {c.phoneNumber}
                  </div>
                  <p className="text-xs text-slate-500 truncate mt-1">
                    {c.lastMessagePreview}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Message Thread */}
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 flex flex-col overflow-hidden">
          {!activeConv ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
              <MessageCircle size={36} className="mb-3 opacity-40" />
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                Select a conversation
              </p>
              <p className="text-xs mt-1 max-w-sm">
                Real inbound webhook messages and outbound Meta WhatsApp Cloud
                API messages will appear here.
              </p>
            </div>
          ) : (
            <>
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-sm">
                    {activeConv.customerName}
                  </h3>
                  <p className="text-xs font-mono text-slate-400">
                    {activeConv.phoneNumber}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      toggleConversationMode("aiEnabled", !activeConv.aiEnabled)
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                      activeConv.aiEnabled
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-slate-50 text-slate-600 border-slate-200"
                    }`}
                  >
                    <Bot size={13} />
                    {activeConv.aiEnabled ? "AI Auto-Reply ON" : "AI Paused"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      toggleConversationMode(
                        "humanHandoff",
                        !activeConv.humanHandoff
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                      activeConv.humanHandoff
                        ? "bg-amber-50 text-amber-700 border-amber-200"
                        : "bg-slate-50 text-slate-600 border-slate-200"
                    }`}
                  >
                    <UserCheck size={13} />
                    {activeConv.humanHandoff
                      ? "Human Handoff Active"
                      : "Hand Off to Human"}
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {threadMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${
                      m.direction === "outbound" ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-md rounded-2xl px-3.5 py-2.5 text-xs ${
                        m.direction === "outbound"
                          ? "gradient-brand text-white"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                      }`}
                    >
                      <p>{m.body}</p>
                      <div className="text-[10px] opacity-75 mt-1 flex items-center justify-between gap-3">
                        <span>{m.status}</span>
                        {m.metaMessageId && (
                          <span className="font-mono truncate max-w-[140px]">
                            {m.metaMessageId}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleSend}
                className="p-3 border-t border-slate-100 dark:border-slate-800 space-y-2"
              >
                {sendError && (
                  <div className="p-2 rounded-lg bg-rose-50 text-rose-700 text-xs">
                    {sendError}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                    placeholder="Template name (optional, e.g. hello_world)"
                    className="w-52 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Type WhatsApp message..."
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={sending || !replyText.trim()}
                    className="p-2.5 rounded-xl text-white gradient-brand disabled:opacity-50"
                  >
                    <Send size={15} />
                  </button>
                </div>
              </form>
            </>
          )}
        </div>

        {/* Customer Profile Panel */}
        <div className="lg:col-span-3 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 p-4 space-y-4 overflow-y-auto">
          <h3 className="font-semibold text-sm border-b border-slate-100 dark:border-slate-800 pb-2">
            Customer Profile
          </h3>
          {!matchedCustomer ? (
            <p className="text-xs text-slate-400">
              {activeConv
                ? "Not yet linked to a CRM record."
                : "Select a conversation to view CRM details."}
            </p>
          ) : (
            <div className="space-y-3 text-xs">
              <div>
                <div className="text-slate-400">Name</div>
                <div className="font-semibold">{matchedCustomer.name}</div>
              </div>
              <div>
                <div className="text-slate-400">Lead Status</div>
                <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 font-semibold">
                  {matchedCustomer.leadStatus}
                </span>
              </div>
              <div>
                <div className="text-slate-400">Marketing Consent</div>
                <div className="font-medium">
                  {matchedCustomer.marketingConsent ? "Verified" : "No Consent"}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Preferred Language</div>
                <div>{matchedCustomer.preferredLanguage}</div>
              </div>
              <div>
                <div className="text-slate-400">Interests</div>
                <div>
                  {matchedCustomer.productInterests.join(", ") || "None"}
                </div>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
            <h4 className="font-semibold text-xs mb-2">AI Processing Stages</h4>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {processingLogs
                .filter((l) => !activePhone || l.phoneNumber === activePhone)
                .slice(0, 12)
                .map((log) => (
                  <div
                    key={log.id}
                    className={`p-2 rounded-lg text-[11px] border ${
                      log.stage === "processing_failed"
                        ? "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900 text-red-700 dark:text-red-300"
                        : log.stage === "reply_sent"
                        ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300"
                        : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    <div className="font-semibold uppercase tracking-wide text-[10px]">
                      {log.stage.replace(/_/g, " ")}
                    </div>
                    <div className="mt-0.5 break-words">{log.detail}</div>
                  </div>
                ))}
              {processingLogs.filter((l) => !activePhone || l.phoneNumber === activePhone).length === 0 && (
                <p className="text-[11px] text-slate-400">
                  No AI processing events yet for this conversation.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
