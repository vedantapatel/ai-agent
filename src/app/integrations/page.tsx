"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Sparkles,
  Database,
  MessageCircle,
  Clock,
  Webhook,
  QrCode,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";

interface SystemSection {
  id: "gemini" | "supabase" | "whatsapp" | "worker" | "webhook";
  name: string;
  description: string;
  configured: boolean;
  connected: boolean;
  missingVars: string[];
  details: string;
  lastCheckedAt: string;
  error?: string;
}

const ICONS = {
  gemini: Sparkles,
  supabase: Database,
  whatsapp: MessageCircle,
  worker: Clock,
  webhook: Webhook,
};

export default function IntegrationsPage() {
  const [sections, setSections] = useState<SystemSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<Record<string, string>>({});

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/integrations");
      if (res.ok) {
        const data = await res.json();
        setSections(data.sections || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleTest = async (target: "gemini" | "supabase" | "whatsapp") => {
    setTestingId(target);
    try {
      const res = await fetch("/api/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target }),
      });
      const data = await res.json();
      setTestResult((prev) => ({
        ...prev,
        [target]: data.connected
          ? `Connected ✓ (${data.verifiedName || data.details || "Verified"})`
          : `Failed: ${data.error || "Check credentials"}`,
      }));
      await loadStatus();
    } finally {
      setTestingId(null);
    }
  };

  return (
    <AppShell title="Integrations">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold">Integration Management Center</h2>
          <p className="text-sm text-slate-500 mt-1">
            Live verification status for Gemini AI, Supabase, Meta WhatsApp
            Cloud API, Background Worker, and Webhooks.
          </p>
        </div>
        <button
          type="button"
          onClick={loadStatus}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#131622] border border-slate-200 dark:border-slate-700"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh All
        </button>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        {sections.map((sec) => {
          const Icon = ICONS[sec.id];
          const testable =
            sec.id === "gemini" ||
            sec.id === "supabase" ||
            sec.id === "whatsapp";

          return (
            <div
              key={sec.id}
              className="p-6 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 space-y-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 flex items-center justify-center">
                    <Icon size={20} />
                  </div>
                  <div>
                    <h3 className="font-bold text-base">{sec.name}</h3>
                    <p className="text-xs text-slate-500">{sec.description}</p>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${
                    sec.connected
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-amber-50 text-amber-700 border border-amber-200"
                  }`}
                >
                  {sec.connected ? (
                    <>
                      <CheckCircle2 size={12} /> Connected
                    </>
                  ) : (
                    <>
                      <AlertTriangle size={12} /> Not Connected
                    </>
                  )}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 text-xs space-y-1.5">
                <div>
                  <strong>Config:</strong>{" "}
                  {sec.configured ? "Configured" : "Incomplete"} •{" "}
                  <span className="text-slate-500">{sec.details}</span>
                </div>
                {sec.missingVars.length > 0 && (
                  <div className="text-amber-700 dark:text-amber-300">
                    <strong>Missing in .env:</strong>{" "}
                    <code className="font-mono">
                      {sec.missingVars.join(", ")}
                    </code>
                  </div>
                )}
                {sec.error && (
                  <div className="text-rose-600">
                    <strong>Error:</strong> {sec.error}
                  </div>
                )}
                <div className="text-[11px] text-slate-400">
                  Last checked: {new Date(sec.lastCheckedAt).toLocaleString()}
                </div>
              </div>

              {testResult[sec.id] && (
                <div className="text-xs font-medium text-purple-600">
                  {testResult[sec.id]}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {testable && (
                  <button
                    type="button"
                    disabled={testingId === sec.id}
                    onClick={() =>
                      handleTest(sec.id as "gemini" | "supabase" | "whatsapp")
                    }
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-white gradient-brand disabled:opacity-50"
                  >
                    {testingId === sec.id
                      ? "Testing Connection..."
                      : "Test Connection"}
                  </button>
                )}
                {sec.id === "whatsapp" && (
                  <Link
                    href="/whatsapp/connect"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <QrCode size={14} />
                    Connect via Official QR
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </AppShell>
  );
}
