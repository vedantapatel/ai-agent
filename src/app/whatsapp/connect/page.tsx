"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, RefreshCw, Unplug, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/AppShell";

interface WhatsAppConnectionStatus {
  connectionMethod: string;
  state: string;
  connected: boolean;
  displayPhoneNumber: string;
  verifiedName: string;
  wabaId: string;
  phoneNumberId: string;
  lastWebhookAt: string | null;
  error: string | null;
}

export default function WhatsAppSettingsPage() {
  const [status, setStatus] = useState<WhatsAppConnectionStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  const loadStatus = useCallback(async () => {
    setActionError("");
    const res = await fetch("/api/whatsapp/connect");
    const raw = await res.text();
    if (!raw.trim()) {
      if (!res.ok) setActionError(`Empty server response (HTTP ${res.status}).`);
      return;
    }
    try {
      const data = JSON.parse(raw) as WhatsAppConnectionStatus & { error?: string };
      if (res.ok) {
        setStatus(data);
      } else {
        setActionError(data.error || `Failed to load status (HTTP ${res.status}).`);
      }
    } catch {
      setActionError(`Invalid server response (HTTP ${res.status}).`);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleDisconnect = async () => {
    setBusy(true);
    setActionError("");
    try {
      await fetch("/api/whatsapp/connect", { method: "DELETE" });
      await loadStatus();
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell title="WhatsApp Connection Settings">
      <div className="max-w-3xl space-y-5">
        <div className="rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h2 className="text-lg font-bold">
                {status?.connectionMethod || "Meta WhatsApp Cloud API"}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Official server-side Meta Graph API connection status and webhook health.
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                status?.connected
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {status?.connected ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
              {status?.state || "Checking..."}
            </span>
          </div>

          {actionError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {actionError}
            </div>
          )}

          {status?.error && !status.connected && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
              Connection Error: {status.error}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3 text-xs pt-2">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
              <div className="text-slate-400">Business Phone Number</div>
              <div className="font-semibold mt-0.5">
                {status?.displayPhoneNumber || "Not verified"}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
              <div className="text-slate-400">Verified Business Name</div>
              <div className="font-semibold mt-0.5">
                {status?.verifiedName || "—"}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
              <div className="text-slate-400">WABA ID / Phone Number ID</div>
              <div className="font-mono text-[11px] mt-0.5">
                {status?.wabaId || "—"} / {status?.phoneNumberId || "—"}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
              <div className="text-slate-400">Last Successful Webhook</div>
              <div className="font-semibold mt-0.5">
                {status?.lastWebhookAt
                  ? new Date(status.lastWebhookAt).toLocaleString()
                  : "No inbound webhooks yet"}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={loadStatus}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white gradient-brand disabled:opacity-60"
            >
              <RefreshCw size={14} />
              Verify Connection
            </button>

            {status?.connected && (
              <button
                type="button"
                disabled={busy}
                onClick={handleDisconnect}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border border-red-200 text-red-600"
              >
                <Unplug size={14} />
                Disconnect
              </button>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 p-5 text-xs text-slate-500 flex items-start gap-3">
          <ShieldCheck size={18} className="text-emerald-600 shrink-0 mt-0.5" />
          <div>
            WhatsApp Cloud API credentials (`WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`,
            `WHATSAPP_BUSINESS_ACCOUNT_ID`) are stored securely on the server.
          </div>
        </div>
      </div>
    </AppShell>
  );
}
