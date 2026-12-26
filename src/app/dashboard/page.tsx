"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  RefreshCw,
  AlertCircle,
  Calendar,
  ShieldCheck,
  ChevronRight,
  Star,
  Sparkles,
  Send,
  Reply,
  X,
  Check,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AppIcon } from "@/components/AppBadge";
import {
  BriefingCategory,
  BriefingRecord,
  FeedItem,
  IntegrationItem,
  UserProfile,
} from "@/lib/types";

interface DashboardData {
  user: UserProfile;
  aiMode: "live" | "simulation";
  integrations: IntegrationItem[];
  briefing: BriefingRecord;
  highPriorityCount: number;
  scheduleCount: number;
  followUpsCount: number;
}

const CATEGORIES: BriefingCategory[] = [
  "Email",
  "Messages",
  "Mentions",
  "Tasks",
  "Follow-Ups",
];

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [drilldownOpen, setDrilldownOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] =
    useState<BriefingCategory>("Email");
  const [replyTarget, setReplyTarget] = useState<FeedItem | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [drafting, setDrafting] = useState(false);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState("");

  const loadDashboard = useCallback(async () => {
    const res = await fetch("/api/dashboard");
    if (res.ok) {
      setData(await res.json());
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleRegenerate = async () => {
    setRefreshing(true);
    try {
      await fetch("/api/briefings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "regenerate" }),
      });
      await loadDashboard();
      setToast("Intelligence briefing refreshed.");
      setTimeout(() => setToast(""), 3000);
    } finally {
      setRefreshing(false);
    }
  };

  const handleDraftWithAI = async () => {
    if (!replyTarget) return;
    setDrafting(true);
    try {
      const res = await fetch("/api/emails/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "draft",
          to: replyTarget.senderEmail || "contact@example.com",
          subject: `Re: ${replyTarget.title}`,
          originalSnippet: replyTarget.snippet,
        }),
      });
      const json = await res.json();
      if (json.draft) setReplyBody(json.draft);
    } finally {
      setDrafting(false);
    }
  };

  const handleSendReply = async () => {
    if (!replyTarget || !replyBody.trim()) return;
    setSending(true);
    try {
      const res = await fetch("/api/emails/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send",
          to: replyTarget.senderEmail || "contact@example.com",
          subject: `Re: ${replyTarget.title}`,
          body: replyBody,
        }),
      });
      if (res.ok) {
        setToast(`Reply sent to ${replyTarget.sender}`);
        setReplyTarget(null);
        setReplyBody("");
        setTimeout(() => setToast(""), 3000);
      }
    } finally {
      setSending(false);
    }
  };

  if (!data) {
    return (
      <AppShell title="Dashboard">
        <div className="space-y-4 animate-pulse">
          <div className="h-32 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="grid md:grid-cols-3 gap-4">
            <div className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800" />
            <div className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800" />
            <div className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          </div>
        </div>
      </AppShell>
    );
  }

  const connectedNames = data.integrations
    .filter((i) => i.connected)
    .map((i) => i.name)
    .join(" and ");

  const filteredItems = data.briefing.items.filter(
    (i) => i.category === selectedCategory
  );

  return (
    <AppShell title="Dashboard">
      {toast && (
        <div className="mb-4 px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-medium flex items-center gap-2">
          <Check size={15} /> {toast}
        </div>
      )}

      {/* Hero Welcome Banner */}
      <div className="rounded-2xl p-6 sm:p-7 bg-gradient-to-r from-purple-50 via-indigo-50/60 to-white dark:from-[#1b1630] dark:via-[#141728] dark:to-[#131622] border border-purple-200/70 dark:border-purple-900/50 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold tracking-widest text-purple-600 dark:text-purple-400 uppercase flex items-center gap-1.5">
            <Sparkles size={13} /> Cognitive Live Sync Engine Active
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold mt-1.5">
            Welcome back,{" "}
            <span className="bg-gradient-to-r from-purple-600 to-indigo-500 bg-clip-text text-transparent">
              {data.user.name}
            </span>
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Gemini has summarized communications across your connected platforms (
            {connectedNames || "Simulation Mode"}).
          </p>
          <p className="text-xs text-slate-400 mt-2">
            {new Date().toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </p>
        </div>

        <button
          type="button"
          onClick={handleRegenerate}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white gradient-brand shadow-md shadow-purple-500/25 hover:opacity-95 disabled:opacity-60 shrink-0 transition"
        >
          <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
          {refreshing ? "Refreshing..." : "Refresh / Regenerate"}
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid sm:grid-cols-3 gap-4 mt-6">
        <button
          type="button"
          onClick={() => {
            setSelectedCategory("Tasks");
            setDrilldownOpen(true);
          }}
          className="text-left p-5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 shadow-sm hover:border-purple-300 transition flex items-center justify-between"
        >
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 rounded-2xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 flex items-center justify-center">
              <AlertCircle size={22} />
            </div>
            <div>
              <div className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                Important
              </div>
              <div className="text-2xl font-bold mt-0.5">
                {data.highPriorityCount}
              </div>
              <div className="text-xs font-medium text-purple-600">
                {data.highPriorityCount} high priority
              </div>
            </div>
          </div>
          <ChevronRight size={18} className="text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => {
            setSelectedCategory("Email");
            setDrilldownOpen(true);
          }}
          className="text-left p-5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 shadow-sm hover:border-blue-300 transition flex items-center justify-between"
        >
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 flex items-center justify-center">
              <Calendar size={22} />
            </div>
            <div>
              <div className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                Schedule
              </div>
              <div className="text-2xl font-bold mt-0.5">
                {data.scheduleCount}
              </div>
              <div className="text-xs font-medium text-blue-600">
                {data.scheduleCount} scheduled
              </div>
            </div>
          </div>
          <ChevronRight size={18} className="text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => {
            setSelectedCategory("Follow-Ups");
            setDrilldownOpen(true);
          }}
          className="text-left p-5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 shadow-sm hover:border-emerald-300 transition flex items-center justify-between"
        >
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center">
              <ShieldCheck size={22} />
            </div>
            <div>
              <div className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                Follow-Ups
              </div>
              <div className="text-2xl font-bold mt-0.5">
                {data.followUpsCount}
              </div>
              <div className="text-xs font-medium text-emerald-600">
                {data.followUpsCount} due today
              </div>
            </div>
          </div>
          <ChevronRight size={18} className="text-slate-400" />
        </button>
      </div>

      {/* Main 3 Cards */}
      <div className="grid lg:grid-cols-3 gap-5 mt-6">
        {/* Today's Brief */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-sm">TODAY&apos;S BRIEF</h3>
              <p className="text-[11px] text-slate-400">
                Updated {data.briefing.dateLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDrilldownOpen((o) => !o)}
              className="px-3 py-1 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {drilldownOpen ? "Hide details" : "View all"}
            </button>
          </div>
          <div className="space-y-3">
            {data.briefing.items.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                No briefing items yet. Connect an app in Integrations or switch to Demo Account.
              </p>
            ) : (
              data.briefing.items.slice(0, 3).map((item) => (
              <div
                key={item.id}
                onClick={() => {
                  setSelectedCategory(item.category);
                  setDrilldownOpen(true);
                }}
                className="flex items-center justify-between gap-3 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <AppIcon id={item.source} size="sm" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {item.timestamp}
                    </div>
                  </div>
                </div>
                <span className="w-6 h-6 rounded-full border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-400 shrink-0">
                  <Check size={12} />
                </span>
              </div>
            ))
            )}
          </div>
        </div>

        {/* Connected Apps */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-sm">CONNECTED APPS</h3>
            <Link
              href="/integrations"
              className="px-3 py-1 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Manage
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {data.integrations.slice(0, 4).map((app) => (
              <div
                key={app.id}
                className="relative p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex flex-col items-center text-center"
              >
                <span
                  className={`absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full ${
                    app.connected ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-600"
                  }`}
                />
                <AppIcon id={app.id} size="md" />
                <div className="text-xs font-semibold mt-2">{app.name}</div>
                <div
                  className={`text-[11px] font-medium mt-0.5 ${
                    app.connected ? "text-emerald-600" : "text-slate-400"
                  }`}
                >
                  {app.status}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Priority Items */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Star size={16} className="text-amber-500" />
              <h3 className="font-semibold text-sm">PRIORITY ITEMS</h3>
            </div>
            <Link
              href="/briefing"
              className="px-3 py-1 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              View all
            </Link>
          </div>
          <div className="space-y-3">
            {data.briefing.items
              .filter((i) => i.priority === "High")
              .slice(0, 3)
              .map((item) => (
                <div
                  key={item.id}
                  onClick={() => {
                    setSelectedCategory(item.category);
                    setDrilldownOpen(true);
                  }}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <AppIcon id={item.source} size="sm" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-400 capitalize">
                        {item.source}
                      </div>
                    </div>
                  </div>
                  <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                </div>
              ))}
          </div>
        </div>
      </div>

      {/* Category Drilldown & Inline Email Composer */}
      {drilldownOpen && (
        <div className="mt-6 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-base">{data.briefing.title}</h3>
            <button
              type="button"
              onClick={() => setDrilldownOpen(false)}
              className="text-xs text-slate-500 hover:text-slate-800"
            >
              Close
            </button>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
            {data.briefing.summary}
          </p>

          <div className="grid md:grid-cols-12 gap-6">
            <div className="md:col-span-3 space-y-1.5">
              <div className="text-[11px] font-bold text-slate-400 uppercase mb-2">
                Categories
              </div>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                    selectedCategory === cat
                      ? "bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300"
                      : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <span>{cat}</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px]">
                    {data.briefing.counts[cat]}
                  </span>
                </button>
              ))}
            </div>

            <div className="md:col-span-9 space-y-4">
              {replyTarget && (
                <div className="p-5 rounded-2xl border border-purple-200 dark:border-purple-800 bg-purple-50/40 dark:bg-purple-950/20 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-sm">
                      Compose Email Reply
                    </h4>
                    <button
                      type="button"
                      onClick={() => setReplyTarget(null)}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X size={16} />
                    </button>
                  </div>
                  <div className="text-xs text-slate-500">
                    Replying to: <strong>{replyTarget.sender}</strong> (
                    {replyTarget.senderEmail || "contact@example.com"})
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold">Message</label>
                    <button
                      type="button"
                      onClick={handleDraftWithAI}
                      disabled={drafting}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-600 hover:underline"
                    >
                      <Sparkles size={13} />
                      {drafting ? "Drafting..." : "Draft with AI"}
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    placeholder="Write your reply, or click 'Draft with AI' to get a suggestion..."
                    className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                  <button
                    type="button"
                    onClick={handleSendReply}
                    disabled={sending || !replyBody.trim()}
                    className="w-full py-2.5 rounded-xl text-sm font-semibold text-white gradient-brand disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    <Send size={15} />
                    {sending ? "Sending..." : "Send Email"}
                  </button>
                </div>
              )}

              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3">
                    <AppIcon id={item.source} size="sm" />
                    <div>
                      <div className="font-semibold text-sm">{item.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {item.sender} • {item.timestamp}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5">
                        {item.snippet}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                        item.priority === "High"
                          ? "bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300"
                          : "bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300"
                      }`}
                    >
                      {item.priority}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setReplyTarget(item);
                        setReplyBody("");
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Reply size={13} /> Reply
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
