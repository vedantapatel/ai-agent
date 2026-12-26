"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Megaphone,
  Plus,
  Play,
  Pause,
  XCircle,
  CheckCircle2,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Modal } from "@/components/Modal";
import { CampaignRecord, WhatsAppTemplateRecord } from "@/lib/types";

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [templates, setTemplates] = useState<WhatsAppTemplateRecord[]>([]);
  const [eligibleCount, setEligibleCount] = useState(0);
  const [totalCustomers, setTotalCustomers] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);

  const [name, setName] = useState("");
  const [instruction, setInstruction] = useState("");
  const [templateName, setTemplateName] = useState("hello_world");
  const [filterInterest, setFilterInterest] = useState("");
  const [actionError, setActionError] = useState("");
  const [syncingTpl, setSyncingTpl] = useState(false);

  const loadCampaigns = useCallback(async () => {
    const res = await fetch("/api/campaigns");
    if (res.ok) {
      const data = await res.json();
      setCampaigns(data.campaigns || []);
      setTemplates(data.templates || []);
      setEligibleCount(data.eligibleCount || 0);
      setTotalCustomers(data.totalCustomers || 0);
      if (data.templates?.length > 0 && templateName === "hello_world") {
        setTemplateName(data.templates[0].name);
      }
    }
  }, [templateName]);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  const handleSyncTemplates = async () => {
    setSyncingTpl(true);
    setActionError("");
    try {
      const res = await fetch("/api/whatsapp/templates", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || "Failed to sync Meta templates");
      } else {
        setTemplates(data.templates || []);
      }
    } finally {
      setSyncingTpl(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        instruction,
        templateName,
        filterInterest,
      }),
    });
    if (res.ok) {
      setCreateOpen(false);
      setName("");
      setInstruction("");
      await loadCampaigns();
    }
  };

  const handleAction = async (
    id: string,
    action: "approve_and_send" | "pause" | "resume" | "cancel"
  ) => {
    setActionError("");
    const res = await fetch("/api/campaigns", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      setActionError(data?.error || "Campaign action failed");
    }
    await loadCampaigns();
  };

  const selectedTpl = templates.find((t) => t.name === templateName);

  return (
    <AppShell title="Campaign Manager">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold">Campaign Manager</h2>
          <p className="text-sm text-slate-500">
            Approved Meta Templates + AI Variable Personalization. Eligible
            consented recipients: <strong>{eligibleCount}</strong> /{" "}
            {totalCustomers} • Approved Templates: <strong>{templates.length}</strong>
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={syncingTpl}
            onClick={handleSyncTemplates}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#131622] border border-slate-200 dark:border-slate-700"
          >
            <RefreshCw size={13} className={syncingTpl ? "animate-spin" : ""} />
            {syncingTpl ? "Syncing..." : "Sync Meta Templates"}
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white gradient-brand shadow-md"
          >
            <Plus size={15} /> Create Campaign
          </button>
        </div>
      </div>

      {actionError && (
        <div className="mb-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
          {actionError}
        </div>
      )}

      {campaigns.length === 0 ? (
        <div className="p-12 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 text-center">
          <Megaphone size={36} className="mx-auto text-slate-300 mb-3" />
          <h3 className="font-semibold text-sm">No campaigns created yet</h3>
          <p className="text-xs text-slate-500 mt-1">
            Sync your approved Meta WhatsApp templates, then create a campaign
            with AI variable personalization.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {campaigns.map((c) => {
            const sentCount = c.recipients.filter((r) => r.status === "sent").length;
            const failedCount = c.recipients.filter((r) => r.status === "failed").length;
            return (
              <div
                key={c.id}
                className="p-5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-base">{c.name}</h3>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-50 text-purple-700">
                        {c.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Template: <code className="font-mono">{c.templateName}</code>{" "}
                      ({c.templateCategory} • {c.templateLanguage}) • Eligible:{" "}
                      {c.recipients.length} • Sent: {sentCount} • Failed:{" "}
                      {failedCount}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {c.status === "Awaiting Approval" && (
                      <button
                        type="button"
                        onClick={() => handleAction(c.id, "approve_and_send")}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700"
                      >
                        <CheckCircle2 size={13} /> Approve & Send
                      </button>
                    )}
                    {c.status === "Running" && (
                      <button
                        type="button"
                        onClick={() => handleAction(c.id, "pause")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200"
                      >
                        <Pause size={13} /> Pause
                      </button>
                    )}
                    {c.status === "Paused" && (
                      <button
                        type="button"
                        onClick={() => handleAction(c.id, "resume")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200"
                      >
                        <Play size={13} /> Resume
                      </button>
                    )}
                    {c.status !== "Cancelled" && c.status !== "Completed" && (
                      <button
                        type="button"
                        onClick={() => handleAction(c.id, "cancel")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 border border-rose-200"
                      >
                        <XCircle size={13} /> Cancel
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 text-xs space-y-1">
                  <div className="text-[11px] font-semibold text-slate-400 uppercase">
                    Approved Template Body
                  </div>
                  <div>{c.templateBody}</div>
                </div>

                {c.recipients.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold text-slate-400 uppercase">
                      Personalized Recipient Previews
                    </div>
                    <div className="grid sm:grid-cols-2 gap-2 text-xs">
                      {c.recipients.slice(0, 6).map((r) => (
                        <div
                          key={r.customerId}
                          className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800"
                        >
                          <div className="flex items-center justify-between font-semibold">
                            <span className="inline-flex items-center gap-1">
                              <ShieldCheck
                                size={12}
                                className="text-emerald-600"
                              />
                              {r.name} ({r.phone})
                            </span>
                            <span className="text-[10px] uppercase text-slate-400">
                              {r.status}
                            </span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-400 mt-1">
                            {r.renderedPreview}
                          </p>
                          {r.errorMessage && (
                            <p className="text-rose-600 mt-1">{r.errorMessage}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create WhatsApp Campaign"
        subtitle="Gemini personalizes only permitted template variables using CRM data."
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1">
              Campaign Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Summer AC Servicing Campaign"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Natural Language Instruction *
            </label>
            <textarea
              rows={2}
              required
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder="Ask consented customers whether they need AC servicing this week..."
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Approved Meta Template
              </label>
              {templates.length > 0 ? (
                <select
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.name}>
                      {t.name} ({t.category} • {t.language} • {t.variableCount} vars)
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder="hello_world"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Filter by Interest (optional)
              </label>
              <input
                type="text"
                value={filterInterest}
                onChange={(e) => setFilterInterest(e.target.value)}
                placeholder="e.g. AC Servicing"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>
          </div>

          {selectedTpl && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
              <div className="font-semibold text-slate-500 mb-1">
                Selected Approved Template Body ({selectedTpl.variableCount}{" "}
                variables):
              </div>
              <p>{selectedTpl.bodyText}</p>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-xs font-semibold text-white gradient-brand"
            >
              Generate Personalized Preview
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
