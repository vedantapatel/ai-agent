"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bell,
  Clock,
  Flag,
  CheckCircle2,
  Plus,
  RefreshCw,
  Sparkles,
  Check,
  PauseCircle,
  ListTodo,
  ArrowRight,
  Wand2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AppIcon } from "@/components/AppBadge";
import { Modal } from "@/components/Modal";
import {
  AlertItem,
  IntegrationId,
  PriorityLevel,
  SuggestedAlert,
} from "@/lib/types";

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [suggested, setSuggested] = useState<SuggestedAlert[]>([]);
  const [activeAlert, setActiveAlert] = useState<AlertItem | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  // Alert detail composer state
  const [guidance, setGuidance] = useState("");
  const [draftReply, setDraftReply] = useState("");
  const [busyAction, setBusyAction] = useState("");

  // Create alert form
  const [name, setName] = useState("");
  const [priority, setPriority] = useState<PriorityLevel>("Medium");
  const [description, setDescription] = useState("");
  const [source, setSource] = useState<IntegrationId>("gmail");
  const [triggerRule, setTriggerRule] = useState("");

  const loadAlerts = useCallback(async () => {
    const res = await fetch("/api/alerts");
    if (res.ok) {
      const data = await res.json();
      setAlerts(data.alerts || []);
      setSuggested(data.suggestedAlerts || []);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const handleAlertAction = async (
    id: string,
    action: "resolve" | "snooze" | "generate_summary" | "suggest_action" | "draft_reply"
  ) => {
    setBusyAction(action);
    try {
      const res = await fetch("/api/alerts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action, guidance }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.alerts) setAlerts(data.alerts);
        if (data.alert) setActiveAlert(data.alert);
        if (data.draft) setDraftReply(data.draft);
      }
    } finally {
      setBusyAction("");
    }
  };

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/alerts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: name,
        description,
        priority,
        source,
        triggerRule: triggerRule || description,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setAlerts(data.alerts || []);
      setCreateOpen(false);
      setName("");
      setDescription("");
      setTriggerRule("");
    }
  };

  const handleUseSuggested = async (s: SuggestedAlert) => {
    const res = await fetch("/api/alerts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: s.title,
        description: s.description,
        priority: s.priority,
        source: s.apps[0] || "gmail",
        triggerRule: s.triggerRule,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setAlerts(data.alerts || []);
    }
  };

  const activeCount = alerts.filter((a) => a.status === "Triggered").length;
  const highCount = alerts.filter(
    (a) => a.priority === "High" && a.status === "Triggered"
  ).length;
  const resolvedCount = alerts.filter((a) => a.status === "Resolved").length;

  return (
    <AppShell title="Alerts">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold">Alerts</h2>
          <p className="text-sm text-slate-500">
            Important alerts from your connected apps, monitored in the
            background.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 shadow-md transition"
        >
          <Plus size={15} /> Create New Alert
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {[
          {
            label: "Active Alerts",
            value: activeCount,
            icon: Bell,
            color: "bg-rose-50 dark:bg-rose-950/40 text-rose-500",
          },
          {
            label: "Triggered Today",
            value: alerts.length,
            icon: Clock,
            color: "bg-blue-50 dark:bg-blue-950/40 text-blue-500",
          },
          {
            label: "High Priority Alerts",
            value: highCount,
            icon: Flag,
            color: "bg-amber-50 dark:bg-amber-950/40 text-amber-500",
          },
          {
            label: "Resolved Alerts",
            value: resolvedCount,
            icon: CheckCircle2,
            color: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-500",
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="p-5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 shadow-sm"
            >
              <div
                className={`w-9 h-9 rounded-xl ${kpi.color} flex items-center justify-center mb-3`}
              >
                <Icon size={18} />
              </div>
              <div className="text-2xl font-bold">{kpi.value}</div>
              <div className="text-xs text-slate-500 mt-0.5">{kpi.label}</div>
            </div>
          );
        })}
      </div>

      {/* Main Split */}
      <div className="grid lg:grid-cols-12 gap-5">
        {/* Timeline */}
        <div className="lg:col-span-8 p-5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-base">Recent Alerts Timeline</h3>
              <p className="text-xs text-slate-500">
                Realtime updates from AI and custom monitoring jobs.
              </p>
            </div>
            <button
              type="button"
              onClick={loadAlerts}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              aria-label="Refresh alerts"
            >
              <RefreshCw size={15} />
            </button>
          </div>

          <div className="space-y-3.5">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                onClick={() => {
                  setActiveAlert(alert);
                  setDraftReply("");
                  setGuidance("");
                }}
                className={`p-4 rounded-2xl border cursor-pointer transition hover:shadow-sm ${
                  alert.priority === "High" && alert.status === "Triggered"
                    ? "border-rose-200 dark:border-rose-900/70 bg-rose-50/20 dark:bg-rose-950/10"
                    : "border-slate-200 dark:border-slate-800"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <AppIcon id={alert.source} size="sm" />
                    <div>
                      <h4 className="font-semibold text-sm">{alert.title}</h4>
                      <p className="text-xs text-slate-500 mt-1">
                        {alert.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-3">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 capitalize">
                          {alert.source}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            alert.priority === "High"
                              ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                              : alert.priority === "Medium"
                              ? "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {alert.priority}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            alert.status === "Resolved"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300"
                          }`}
                        >
                          {alert.status}
                        </span>
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {alert.createdAt}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* AI Suggested Alerts */}
        <div className="lg:col-span-4 p-5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 h-fit">
          <div className="flex items-center gap-2 mb-1">
            <Sparkles size={16} className="text-purple-600" />
            <h3 className="font-semibold text-base">AI Suggested Alerts</h3>
          </div>
          <p className="text-xs text-slate-500 mb-4">
            Generated from real connected app activity.
          </p>

          <div className="space-y-3.5">
            {suggested.map((s) => (
              <div
                key={s.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-semibold text-sm">{s.title}</h4>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-600">
                    {s.priority}
                  </span>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {s.description}
                </p>
                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-1.5">
                    {s.apps.map((a) => (
                      <AppIcon key={a} id={a} size="sm" />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUseSuggested(s)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-white gradient-brand hover:opacity-95"
                  >
                    <Wand2 size={12} /> Use
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Alert Detail Modal */}
      <Modal
        open={Boolean(activeAlert)}
        onClose={() => setActiveAlert(null)}
        icon={activeAlert ? <AppIcon id={activeAlert.source} size="md" /> : undefined}
        title={activeAlert?.title || ""}
        subtitle={
          activeAlert
            ? `${activeAlert.source} • ${activeAlert.createdAt}`
            : undefined
        }
      >
        {activeAlert && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-600">
                {activeAlert.priority} Priority
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700">
                {activeAlert.status}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="font-semibold text-slate-700 dark:text-slate-300">
                Alert Content
              </div>
              <p className="text-slate-600 dark:text-slate-400">
                {activeAlert.description}
              </p>
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                <strong>Trigger rule:</strong> {activeAlert.triggerRule}
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">AI Summary</span>
                <button
                  type="button"
                  disabled={busyAction === "generate_summary"}
                  onClick={() =>
                    handleAlertAction(activeAlert.id, "generate_summary")
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-purple-600 border border-purple-200 hover:bg-purple-50"
                >
                  <Sparkles size={12} />
                  {busyAction === "generate_summary"
                    ? "Generating..."
                    : "Generate Summary"}
                </button>
              </div>
              <p className="text-xs text-slate-500 whitespace-pre-line">
                {activeAlert.aiSummary ||
                  "Generate an AI summary to get key bullet points instantly."}
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">AI Suggested Action</span>
                <button
                  type="button"
                  disabled={busyAction === "suggest_action"}
                  onClick={() =>
                    handleAlertAction(activeAlert.id, "suggest_action")
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-purple-600 border border-purple-200 hover:bg-purple-50"
                >
                  Suggest Next Action
                </button>
              </div>
              <p className="text-xs text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/30 p-2.5 rounded-lg">
                {activeAlert.aiSuggestedAction ||
                  "Click 'Suggest Next Action' to get an AI-recommended next step."}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => handleAlertAction(activeAlert.id, "resolve")}
                className="py-2 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center gap-1.5"
              >
                <Check size={14} /> Resolve
              </button>
              <button
                type="button"
                onClick={() => handleAlertAction(activeAlert.id, "snooze")}
                className="py-2 rounded-xl text-xs font-semibold bg-slate-50 text-slate-700 border border-slate-200 flex items-center justify-center gap-1.5"
              >
                <PauseCircle size={14} /> Snooze
              </button>
              <button
                type="button"
                onClick={() => setActiveAlert(null)}
                className="py-2 rounded-xl text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center gap-1.5"
              >
                <ListTodo size={14} /> Task
              </button>
              <button
                type="button"
                onClick={() => setActiveAlert(null)}
                className="py-2 rounded-xl text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200 flex items-center justify-center gap-1.5"
              >
                <ArrowRight size={14} /> Follow-up
              </button>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold">AI Reply Composer</div>
                  <div className="text-[11px] text-slate-400">
                    Draft, edit, and send a reply directly.
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyAction === "draft_reply"}
                  onClick={() => handleAlertAction(activeAlert.id, "draft_reply")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white gradient-brand"
                >
                  <Sparkles size={13} />
                  {busyAction === "draft_reply" ? "Drafting..." : "Generate draft"}
                </button>
              </div>
              <input
                type="text"
                value={guidance}
                onChange={(e) => setGuidance(e.target.value)}
                placeholder="Reply guidance (optional): e.g., 'Politely decline and suggest next week'"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
              {draftReply && (
                <textarea
                  rows={4}
                  value={draftReply}
                  onChange={(e) => setDraftReply(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Create New Alert Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Alert"
        subtitle="Monitor selected app data and save matches to your alerts feed."
      >
        <form onSubmit={handleCreateAlert} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Alert name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Urgent Client Invoice"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Priority level
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Description
            </label>
            <textarea
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Selected app
            </label>
            <div className="flex flex-wrap gap-2">
              {(["gmail", "whatsapp", "slack", "telegram", "discord"] as IntegrationId[]).map(
                (appId) => (
                  <button
                    key={appId}
                    type="button"
                    onClick={() => setSource(appId)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-medium capitalize flex items-center gap-1.5 ${
                      source === appId
                        ? "border-rose-400 bg-rose-50 dark:bg-rose-950/40 text-rose-700"
                        : "border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    <AppIcon id={appId} size="sm" /> {appId}
                  </button>
                )
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Alert condition or trigger rule
            </label>
            <textarea
              rows={2}
              value={triggerRule}
              onChange={(e) => setTriggerRule(e.target.value)}
              placeholder="Example: Alert me when Gmail has an unread client email that mentions urgent, deadline, invoice, or follow up."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 shadow-md"
            >
              Create Alert
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
