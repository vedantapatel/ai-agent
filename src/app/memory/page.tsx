"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Brain, Plus, Search, Trash2, History, Check } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AgentInstructionsConfig, AgentMemoryRecord } from "@/lib/types";

export default function MemoryPage() {
  const [instructions, setInstructions] =
    useState<AgentInstructionsConfig | null>(null);
  const [memories, setMemories] = useState<AgentMemoryRecord[]>([]);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [savedNotice, setSavedNotice] = useState(false);

  const [memTitle, setMemTitle] = useState("");
  const [memContent, setMemContent] = useState("");
  const [memCategory, setMemCategory] =
    useState<AgentMemoryRecord["category"]>("business");

  const loadMemory = useCallback(async () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category !== "all") params.set("category", category);
    const res = await fetch(`/api/memory?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setInstructions(data.instructions || null);
      setMemories(data.memories || []);
    }
  }, [q, category]);

  useEffect(() => {
    loadMemory();
  }, [loadMemory]);

  const saveInstructions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!instructions) return;
    const res = await fetch("/api/memory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "instructions",
        employeeName: instructions.employeeName,
        businessName: instructions.businessName,
        employeeRole: instructions.employeeRole,
        tone: instructions.tone,
        workingHours: instructions.workingHours,
        systemInstructions: instructions.systemInstructions,
      }),
    });
    if (res.ok) {
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
      await loadMemory();
    }
  };

  const restoreVersion = async (version: number) => {
    await fetch("/api/memory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "restore_version", version }),
    });
    await loadMemory();
  };

  const addMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/memory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "memory",
        category: memCategory,
        title: memTitle,
        content: memContent,
      }),
    });
    if (res.ok) {
      setMemTitle("");
      setMemContent("");
      await loadMemory();
    }
  };

  const deleteMemory = async (id: string) => {
    await fetch(`/api/memory?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await loadMemory();
  };

  return (
    <AppShell title="Agent Memory & Instructions">
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Editable Agent Instructions */}
        <div className="lg:col-span-6 p-6 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 space-y-4">
          <h2 className="text-lg font-bold">Editable AI Employee Instructions</h2>
          {instructions && (
            <form onSubmit={saveInstructions} className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Employee Name
                  </label>
                  <input
                    type="text"
                    value={instructions.employeeName}
                    onChange={(e) =>
                      setInstructions({
                        ...instructions,
                        employeeName: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Business Name
                  </label>
                  <input
                    type="text"
                    value={instructions.businessName}
                    onChange={(e) =>
                      setInstructions({
                        ...instructions,
                        businessName: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Tone & Language
                  </label>
                  <input
                    type="text"
                    value={instructions.tone}
                    onChange={(e) =>
                      setInstructions({ ...instructions, tone: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Working Hours
                  </label>
                  <input
                    type="text"
                    value={instructions.workingHours}
                    onChange={(e) =>
                      setInstructions({
                        ...instructions,
                        workingHours: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  System Instructions
                </label>
                <textarea
                  rows={6}
                  value={instructions.systemInstructions}
                  onChange={(e) =>
                    setInstructions({
                      ...instructions,
                      systemInstructions: e.target.value,
                    })
                  }
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white gradient-brand"
                >
                  Save Instructions
                </button>
                {savedNotice && (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-600 font-medium">
                    <Check size={14} /> Saved (new version created)
                  </span>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 mb-2">
                  <History size={13} /> Version History
                </div>
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {instructions.versions.map((v) => (
                    <div
                      key={v.version}
                      className="flex items-center justify-between text-[11px] px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900"
                    >
                      <span>
                        v{v.version} •{" "}
                        {new Date(v.createdAt).toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => restoreVersion(v.version)}
                        className="text-purple-600 font-semibold hover:underline"
                      >
                        Restore
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Persistent Memory Vault */}
        <div className="lg:col-span-6 p-6 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 space-y-4">
          <div className="flex items-center gap-2">
            <Brain size={18} className="text-purple-600" />
            <h2 className="text-lg font-bold">Persistent Memory Vault</h2>
          </div>

          <form onSubmit={addMemory} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="grid sm:grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={memTitle}
                onChange={(e) => setMemTitle(e.target.value)}
                placeholder="Memory fact title..."
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <select
                value={memCategory}
                onChange={(e) =>
                  setMemCategory(e.target.value as AgentMemoryRecord["category"])
                }
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              >
                <option value="business">Business Memory</option>
                <option value="customer">Customer Memory</option>
                <option value="conversation">Conversation Summary</option>
                <option value="agent">Agent Memory</option>
              </select>
            </div>
            <textarea
              rows={2}
              required
              value={memContent}
              onChange={(e) => setMemContent(e.target.value)}
              placeholder="Confirmed fact to remember..."
              className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white gradient-brand"
            >
              <Plus size={13} /> Save Memory
            </button>
          </form>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search memories..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            >
              <option value="all">All Types</option>
              <option value="business">Business</option>
              <option value="customer">Customer</option>
              <option value="conversation">Conversation</option>
              <option value="agent">Agent</option>
            </select>
          </div>

          <div className="space-y-2.5 max-h-80 overflow-y-auto">
            {memories.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">
                No memories stored yet.
              </p>
            ) : (
              memories.map((m) => (
                <div
                  key={m.id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs">{m.title}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-purple-50 text-purple-700 uppercase">
                        {m.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                      {m.content}
                    </p>
                    <div className="text-[10px] text-slate-400 mt-1">
                      Source: {m.source} •{" "}
                      {new Date(m.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteMemory(m.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
