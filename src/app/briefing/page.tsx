"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  RefreshCw,
  Plus,
  Sparkles,
  Mail,
  MessageSquare,
  AtSign,
  CheckCircle2,
  ArrowRight,
  CalendarClock,
  FileText,
  ChevronRight,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AppIcon } from "@/components/AppBadge";
import { Modal } from "@/components/Modal";
import {
  BriefingCategory,
  BriefingRecord,
  CustomBriefingSchedule,
  IntegrationId,
  IntegrationItem,
  PriorityLevel,
} from "@/lib/types";

const CATEGORY_META: Array<{
  key: BriefingCategory;
  icon: React.ElementType;
  bg: string;
  text: string;
}> = [
  {
    key: "Email",
    icon: Mail,
    bg: "bg-blue-50/80 dark:bg-blue-950/30 border-blue-200/70 dark:border-blue-900",
    text: "text-blue-600",
  },
  {
    key: "Messages",
    icon: MessageSquare,
    bg: "bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200/70 dark:border-emerald-900",
    text: "text-emerald-600",
  },
  {
    key: "Mentions",
    icon: AtSign,
    bg: "bg-purple-50/80 dark:bg-purple-950/30 border-purple-200/70 dark:border-purple-900",
    text: "text-purple-600",
  },
  {
    key: "Tasks",
    icon: CheckCircle2,
    bg: "bg-amber-50/80 dark:bg-amber-950/30 border-amber-200/70 dark:border-amber-900",
    text: "text-amber-600",
  },
  {
    key: "Follow-Ups",
    icon: ArrowRight,
    bg: "bg-rose-50/80 dark:bg-rose-950/30 border-rose-200/70 dark:border-rose-900",
    text: "text-rose-600",
  },
];

export default function BriefingPage() {
  const [briefings, setBriefings] = useState<BriefingRecord[]>([]);
  const [customBriefings, setCustomBriefings] = useState<CustomBriefingSchedule[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationItem[]>([]);
  const [activeBriefingIdx, setActiveBriefingIdx] = useState(0);
  const [regenerating, setRegenerating] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);

  // Form state for Create Custom Briefing
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedApps, setSelectedApps] = useState<IntegrationId[]>(["gmail"]);
  const [selectedCats, setSelectedCats] = useState<BriefingCategory[]>([
    "Email",
    "Tasks",
  ]);
  const [scheduledTime, setScheduledTime] = useState("09:00");
  const [frequency, setFrequency] = useState<"Daily" | "Weekly" | "Hourly">("Daily");
  const [priority, setPriority] = useState<PriorityLevel>("Medium");

  const loadData = useCallback(async () => {
    const res = await fetch("/api/briefings");
    if (res.ok) {
      const json = await res.json();
      setBriefings(json.briefings || []);
      setCustomBriefings(json.customBriefings || []);
      setIntegrations(json.integrations || []);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRegenerate = async () => {
    setRegenerating(true);
    try {
      await fetch("/api/briefings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "regenerate" }),
      });
      await loadData();
      setActiveBriefingIdx(0);
    } finally {
      setRegenerating(false);
    }
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/briefings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_custom",
        title,
        description,
        apps: selectedApps,
        categories: selectedCats,
        scheduledTime,
        frequency,
        priority,
      }),
    });
    if (res.ok) {
      setModalOpen(false);
      setTitle("");
      setDescription("");
      await loadData();
    }
  };

  const toggleApp = (id: IntegrationId) => {
    setSelectedApps((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleCat = (cat: BriefingCategory) => {
    setSelectedCats((prev) =>
      prev.includes(cat) ? prev.filter((x) => x !== cat) : [...prev, cat]
    );
  };

  const current = briefings[activeBriefingIdx];

  return (
    <AppShell title="Briefing">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold">Intelligence Briefing</h2>
          <p className="text-sm text-slate-500">
            Daily digests generated from all your connected platforms.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleRegenerate}
            disabled={regenerating}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#131622] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 transition"
          >
            <RefreshCw size={14} className={regenerating ? "animate-spin" : ""} />
            Regenerate
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white gradient-brand shadow-md hover:opacity-95 transition"
          >
            <Plus size={15} /> Custom Briefing
          </button>
        </div>
      </div>

      {current && (
        <div className="grid lg:grid-cols-12 gap-5">
          {/* Left Column: Today's Briefing + Highlights Feed */}
          <div className="lg:col-span-4 space-y-5">
            <div className="p-5 rounded-2xl bg-gradient-to-br from-purple-50 to-indigo-50/50 dark:from-[#1b1630] dark:to-[#131622] border border-purple-200/80 dark:border-purple-900/50">
              <div className="flex items-center justify-between text-xs mb-3">
                <span className="inline-flex items-center gap-1.5 font-bold text-purple-700 dark:text-purple-300 uppercase">
                  <Sparkles size={14} /> Today&apos;s Briefing
                </span>
                <span className="text-slate-500">{current.dateLabel}</span>
              </div>
              <h3 className="font-bold text-base leading-snug">
                {current.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                {current.summary}
              </p>
              <button
                type="button"
                onClick={() => setDetailsOpen(true)}
                className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-purple-600 hover:underline"
              >
                Open briefing details <ChevronRight size={14} />
              </button>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800">
              <div className="text-[11px] font-bold tracking-wider text-slate-400 uppercase mb-3">
                Highlights Feed
              </div>
              <div className="space-y-3">
                {current.items.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <AppIcon id={item.source} size="sm" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">
                            {item.title}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {item.sender}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {item.timestamp}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 line-clamp-2">
                      {item.snippet}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Middle Column: Category List */}
          <div className="lg:col-span-4 p-5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 h-fit">
            <div className="mb-4">
              <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                Category List
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Explore sections in detail
              </p>
            </div>

            <div className="space-y-3">
              {CATEGORY_META.map((cat) => {
                const Icon = cat.icon;
                const firstItem = current.items.find((i) => i.category === cat.key);
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setDetailsOpen(true)}
                    className={`w-full text-left p-4 rounded-xl border ${cat.bg} hover:scale-[1.01] transition`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 font-semibold text-sm">
                        <Icon size={16} className={cat.text} />
                        <span>{cat.key}</span>
                      </div>
                      <span className={`text-xs font-bold ${cat.text}`}>
                        {current.counts[cat.key]}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 truncate">
                      {firstItem ? firstItem.title : "View details"}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Custom Briefing + Past Briefings */}
          <div className="lg:col-span-4 space-y-5">
            <div className="p-5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                    Custom Briefing
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Automated briefing timing
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                >
                  <Plus size={16} />
                </button>
              </div>
              <div className="space-y-2.5">
                {customBriefings.map((cb) => (
                  <div
                    key={cb.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-3"
                  >
                    <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-500 flex items-center justify-center shrink-0">
                      <CalendarClock size={18} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">
                        {cb.title}
                      </div>
                      <div className="text-xs text-slate-400">
                        {cb.frequency.toLowerCase()} @ {cb.scheduledTime}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800">
              <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase mb-3">
                Past Briefings
              </h3>
              <div className="space-y-2.5">
                {briefings.map((b, idx) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setActiveBriefingIdx(idx)}
                    className={`w-full text-left p-3.5 rounded-xl border flex items-center justify-between gap-2 transition ${
                      activeBriefingIdx === idx
                        ? "border-purple-300 bg-purple-50/40 dark:bg-purple-950/30"
                        : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText size={16} className="text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">
                          {b.title}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {b.dateLabel}
                        </div>
                      </div>
                    </div>
                    <ChevronRight size={15} className="text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Briefing Details Modal */}
      <Modal
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        title={current?.title || "Briefing Details"}
        subtitle={current?.dateLabel}
      >
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
          {current?.summary}
        </p>
        <div className="space-y-3">
          {current?.items.map((item) => (
            <div
              key={item.id}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start gap-3"
            >
              <AppIcon id={item.source} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{item.title}</span>
                  <span className="text-[11px] text-slate-400">
                    {item.category}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">{item.snippet}</p>
              </div>
            </div>
          ))}
        </div>
      </Modal>

      {/* Create Custom Briefing Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Custom Briefing"
        subtitle="Schedule personalized AI-generated briefings"
      >
        <form onSubmit={handleCreateCustom} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Morning Work Digest"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">
              Description / Goal
            </label>
            <textarea
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summarize work emails and messages from the team each morning..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">
              Connected Apps
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {integrations.slice(0, 4).map((app) => {
                const active = selectedApps.includes(app.id);
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => toggleApp(app.id)}
                    className={`p-2.5 rounded-xl border text-left flex items-center justify-between text-xs font-medium transition ${
                      active
                        ? "border-purple-500 bg-purple-50/50 dark:bg-purple-950/40"
                        : "border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <AppIcon id={app.id} size="sm" />
                      {app.name}
                    </span>
                    {!app.connected && (
                      <span className="text-[10px] text-slate-400">
                        NOT CONNECTED
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">
              Categories
            </label>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_META.map((c) => {
                const active = selectedCats.includes(c.key);
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => toggleCat(c.key)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                      active
                        ? "border-purple-500 bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300"
                        : "border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    {c.key}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Scheduled Time *
              </label>
              <input
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Frequency *
              </label>
              <select
                value={frequency}
                onChange={(e) =>
                  setFrequency(e.target.value as "Daily" | "Weekly" | "Hourly")
                }
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              >
                <option value="Daily">Daily</option>
                <option value="Weekly">Weekly</option>
                <option value="Hourly">Hourly</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">
              Priority Level *
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(["High", "Medium", "Low"] as PriorityLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setPriority(lvl)}
                  className={`py-2 rounded-xl text-xs font-semibold border transition ${
                    priority === lvl
                      ? "border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300"
                      : "border-slate-200 dark:border-slate-700"
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="flex-1 py-2.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl text-xs font-semibold text-white gradient-brand shadow-md"
            >
              Create Briefing
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
