"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  AlertCircle,
  QrCode,
  RefreshCw,
  Unplug,
  ShieldCheck,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FacebookSdkState, loadFacebookSdk } from "@/lib/facebook-sdk";

export default function WhatsAppConnectPage() {
  const [status, setStatus] = useState<{
    state: string;
    connected: boolean;
    displayPhoneNumber: string;
    verifiedName: string;
    wabaId: string;
    phoneNumberId: string;
    lastWebhookAt: string | null;
    error: string | null;
    embeddedSignupConfigured: boolean;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [connectionMode, setConnectionMode] = useState<"cloud_api" | "qr_linkage">("cloud_api");
  const [sdkState, setSdkState] = useState<FacebookSdkState>("idle");
  const [sdkError, setSdkError] = useState("");

  const metaAppId = process.env.NEXT_PUBLIC_META_APP_ID || "";
  const configId = process.env.NEXT_PUBLIC_META_EMBEDDED_SIGNUP_CONFIG_ID || "";

  const safeReadJson = async <T,>(
    res: Response
  ): Promise<{ data: T | null; errorText: string }> => {
    const raw = await res.text();
    if (!raw.trim()) {
      return {
        data: null,
        errorText: res.ok ? "" : `Server returned an empty response (HTTP ${res.status}).`,
      };
    }
    try {
      return { data: JSON.parse(raw) as T, errorText: "" };
    } catch {
      return {
        data: null,
        errorText: `Invalid server response (HTTP ${res.status}): ${raw.slice(0, 160)}`,
      };
    }
  };

  const loadStatus = useCallback(async () => {
    const res = await fetch("/api/whatsapp/connect");
    const { data, errorText } = await safeReadJson<typeof status>(res);
    if (res.ok && data) {
      setStatus(data);
    } else if (errorText) {
      setActionError(errorText);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (!metaAppId) {
      setSdkState("error");
      setSdkError("Missing NEXT_PUBLIC_META_APP_ID in environment.");
      return;
    }
    if (!configId) {
      setSdkState("error");
      setSdkError("Missing NEXT_PUBLIC_META_EMBEDDED_SIGNUP_CONFIG_ID in environment.");
      return;
    }

    let cancelled = false;
    setSdkState("loading");
    setSdkError("");
    loadFacebookSdk(metaAppId)
      .then(() => {
        if (!cancelled) setSdkState("ready");
      })
      .catch((err) => {
        if (!cancelled) {
          setSdkState("error");
          setSdkError(err instanceof Error ? err.message : "Failed to load Facebook SDK.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [metaAppId, configId]);

  const handleConnect = () => {
    setActionError("");
    if (!metaAppId || !configId) {
      setActionError(
        "Meta Embedded Signup is not configured. Set NEXT_PUBLIC_META_APP_ID and NEXT_PUBLIC_META_EMBEDDED_SIGNUP_CONFIG_ID in your environment."
      );
      return;
    }
    if (sdkState !== "ready" || !window.FB) {
      setActionError(sdkError || "Facebook SDK is not ready yet.");
      return;
    }

    setBusy(true);
    let callbackFired = false;
    const popupGuard = setTimeout(() => {
      if (!callbackFired) {
        setBusy(false);
        setActionError(
          "Meta popup did not respond. Please allow popups in your browser and ensure this domain is added to App Domains & Valid OAuth Redirect URIs in Meta App Settings."
        );
      }
    }, 15000);

    const processLoginResponse = async (response: {
      authResponse?: { code?: string };
      status?: string;
    }) => {
      callbackFired = true;
      clearTimeout(popupGuard);
      const code = response?.authResponse?.code;
      if (!code) {
        setBusy(false);
        setActionError(
          "Meta Embedded Signup was cancelled or did not return an authorization code."
        );
        return;
      }
      try {
        const res = await fetch("/api/whatsapp/connect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code }),
        });
        const { data, errorText } = await safeReadJson<{ error?: string }>(res);
        if (!res.ok) {
          setActionError(
            data?.error || errorText || `Failed to complete WhatsApp connection (HTTP ${res.status}).`
          );
        } else {
          await loadStatus();
        }
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : "Network error while saving connection."
        );
      } finally {
        setBusy(false);
      }
    };

    try {
      window.FB.login(
        function (response) {
          void processLoginResponse(response).catch((err) => {
            setBusy(false);
            setActionError(
              err instanceof Error ? err.message : "Failed to process Meta signup response."
            );
          });
        },
        {
          config_id: configId,
          response_type: "code",
          override_default_response_type: true,
          extras: {
            setup: {},
            featureType: "whatsapp_business_app_onboarding",
            sessionInfoVersion: "3",
          },
        }
      );
    } catch (err) {
      callbackFired = true;
      clearTimeout(popupGuard);
      setBusy(false);
      setActionError(
        err instanceof Error ? err.message : "Failed to open Meta Embedded Signup popup."
      );
    }
  };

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
    <AppShell title="WhatsApp Business Connection">

      <div className="max-w-3xl space-y-5">
        {/* Connection Mode Selector */}
        <div className="rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
          <h3 className="text-sm font-bold">Select WhatsApp Connection Mode</h3>
          <div className="grid sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setConnectionMode("cloud_api")}
              className={`p-4 rounded-xl border text-left transition ${
                connectionMode === "cloud_api"
                  ? "border-purple-600 bg-purple-50/70 dark:bg-purple-950/30"
                  : "border-slate-200 dark:border-slate-800"
              }`}
            >
              <div className="text-xs font-bold">1. Meta Cloud API Mode</div>
              <div className="text-[11px] text-slate-500 mt-1">
                Use direct Meta Graph API credentials (Access Token + Phone Number ID).
              </div>
            </button>
            <button
              type="button"
              onClick={() => setConnectionMode("qr_linkage")}
              className={`p-4 rounded-xl border text-left transition ${
                connectionMode === "qr_linkage"
                  ? "border-purple-600 bg-purple-50/70 dark:bg-purple-950/30"
                  : "border-slate-200 dark:border-slate-800"
              }`}
            >
              <div className="text-xs font-bold">2. Official QR Linkage Mode</div>
              <div className="text-[11px] text-slate-500 mt-1">
                Link via Meta Embedded Signup & WhatsApp Business App Coexistence QR.
              </div>
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h2 className="text-lg font-bold">Official Meta WhatsApp Cloud API</h2>
              <p className="text-xs text-slate-500 mt-1">
                Connect via Meta Embedded Signup & Coexistence QR onboarding.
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

          {(actionError || sdkError) && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {actionError || sdkError}
            </div>
          )}

          {status?.error && !status.connected && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
              Connection Health: {status.error}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3 text-xs pt-2">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
              <div className="text-slate-400">Business Phone Number</div>
              <div className="font-semibold mt-0.5">
                {status?.displayPhoneNumber || "Not linked"}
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
              <div className="text-slate-400">Last Webhook Received</div>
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
              disabled={busy || sdkState !== "ready"}
              onClick={handleConnect}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white gradient-brand disabled:opacity-60"
            >
              <QrCode size={15} />
              {sdkState === "loading"
                ? "Loading Meta SDK..."
                : connectionMode === "qr_linkage"
                ? "Open Official QR Onboarding"
                : status?.connected
                ? "Link / Reconnect via Official QR"
                : "Connect WhatsApp Business (QR)"}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={loadStatus}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700"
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
            All OAuth tokens are exchanged server-side and encrypted at rest. Coexistence QR
            verification is handled exclusively inside Meta&apos;s official Embedded Signup popup.
          </div>
        </div>
      </div>
    </AppShell>
  );
}
