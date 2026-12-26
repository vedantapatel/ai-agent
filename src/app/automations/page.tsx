"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Workflow, Plus, Play, Trash2, Power } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Modal } from "@/components/Modal";
import { AutomationRuleRecord } from "@/lib/types";

export default function AutomationsPage() {
  const [automations, setAutomations] = useState<AutomationRuleRecord[]>([]);
  const [createOpen, setCreateOpen] = useState(false);

  const [name, setName] = useState("");
  const [naturalInstruction, setNaturalInstruction] = useState("");
  const [triggerType, setTriggerType] =
    useState<AutomationRuleRecord["triggerType"]>("incoming_whatsapp");
  const [conditionKeyword, setConditionKeyword] = useState("");
  const [actionType, setActionType] = useState("search_knowledge_base");

  const loadAutomations = useCallback(async () => {
    const res = await fetch("/api/automations");
    if (res.ok) {
      const data = await res.json();
      setAutomations(data.automations || []);
    }
  }, []);

  useEffect(() => {
    loadAutomations();
  }, [loadAutomations]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/automations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        naturalInstruction,
        triggerType,
        conditionKeyword,
        actionType,
      }),
    });
    if (res.ok) {
      setCreateOpen(false);
      setName("");
      setNaturalInstruction("");
      setConditionKeyword("");
      await loadAutomations();
    }
  };

  const handleAction = async (id: string, action: "toggle" | "run_test") => {
    await fetch("/api/automations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action }),
    });
    await loadAutomations();
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/automations?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await loadAutomations();
  };

  return (
    <AppShell title="Automation Builder">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold">Coded Automation Engine</h2>
          <p className="text-sm text-slate-500">
            Native TypeScript & PostgreSQL automation rules — no external
            workflow tools.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white gradient-brand shadow-md"
        >
          <Plus size={15} /> New Automation
        </button>
      </div>

      {automations.length === 0 ? (
        <div className="p-12 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 text-center">
          <Workflow size={36} className="mx-auto text-slate-300 mb-3" />
          <h3 className="font-semibold text-sm">No automations configured</h3>
          <p className="text-xs text-slate-500 mt-1">
            Create an automation rule using natural language or structured
            triggers and actions.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {automations.map((rule) => (
            <div
              key={rule.id}
              className="p-5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-base">{rule.name}</h3>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        rule.enabled
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {rule.enabled ? "Active" : "Disabled"}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      v{rule.version}
                    </span>
                  </div>
                  {rule.naturalInstruction && (
                    <p className="text-xs text-slate-500 mt-1">
                      {rule.naturalInstruction}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAction(rule.id, "toggle")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700"
                  >
                    <Power size={13} />
                    {rule.enabled ? "Disable" : "Enable"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAction(rule.id, "run_test")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white gradient-brand"
                  >
                    <Play size={13} /> Run
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(rule.id)}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 font-mono">
                  Trigger: {rule.triggerType}
                </span>
                {rule.conditions.keyword && (
                  <span className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-mono">
                    Condition: keyword=&quot;{rule.conditions.keyword}&quot;
                  </span>
                )}
                {rule.actions.map((a, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-mono"
                  >
                    Action: {a.type}
                  </span>
                ))}
              </div>

              {rule.executions.length > 0 && (
                <div className="text-[11px] text-slate-500 pt-1">
                  Last run: {rule.executions[0].status} at{" "}
                  {new Date(rule.executions[0].executedAt).toLocaleString()} (
                  {rule.executions.length} total runs)
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Automation Rule"
        subtitle="Stored as validated JSON rules in PostgreSQL."
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1">
              Rule Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Auto-answer AC Enquiry"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Natural Language Instruction
            </label>
            <textarea
              rows={2}
              value={naturalInstruction}
              onChange={(e) => setNaturalInstruction(e.target.value)}
              placeholder="When a new WhatsApp enquiry arrives, search KB and answer or create a follow-up task..."
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Trigger
              </label>
              <select
                value={triggerType}
                onChange={(e) =>
                  setTriggerType(
                    e.target.value as AutomationRuleRecord["triggerType"]
                  )
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              >
                <option value="incoming_whatsapp">New WhatsApp message</option>
                <option value="new_customer">New customer</option>
                <option value="new_lead">New lead</option>
                <option value="customer_reply">Customer reply</option>
                <option value="followup_due">Follow-up due</option>
                <option value="scheduled_time">Scheduled time</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Action
              </label>
              <select
                value={actionType}
                onChange={(e) => setActionType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              >
                <option value="search_knowledge_base">
                  Search knowledge base
                </option>
                <option value="send_whatsapp_reply">
                  Send eligible WhatsApp reply
                </option>
                <option value="create_task">Create follow-up task</option>
                <option value="update_lead_status">Update lead status</option>
                <option value="notify_owner">Notify owner</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Condition Keyword (optional)
            </label>
            <input
              type="text"
              value={conditionKeyword}
              onChange={(e) => setConditionKeyword(e.target.value)}
              placeholder="e.g. servicing, price, quote"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
          </div>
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
              Save Rule
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
