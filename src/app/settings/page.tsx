"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck, Lock, KeyRound, Check } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { UserProfile } from "@/lib/types";

export default function SettingsPage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [name, setName] = useState("");
  const [aiMode, setAiMode] = useState<"live" | "simulation">("simulation");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user) {
          setUser(data.user);
          setName(data.user.name);
          setAiMode(data.aiMode || "simulation");
        }
      });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (res.ok) {
      const data = await res.json();
      setUser(data.user);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    }
  };

  return (
    <AppShell title="Settings">
      <div className="max-w-3xl space-y-6">
        <div>
          <h2 className="text-2xl font-bold">Workspace Settings</h2>
          <p className="text-sm text-slate-500">
            Manage your profile, security posture, and environment status.
          </p>
        </div>

        <form
          onSubmit={handleSave}
          className="p-6 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 space-y-4"
        >
          <h3 className="font-semibold text-base">Profile</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Email
              </label>
              <input
                type="email"
                disabled
                value={user?.email || ""}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/60 text-sm text-slate-500"
              />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-xs font-semibold text-white gradient-brand"
            >
              Save Changes
            </button>
            {saved && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                <Check size={14} /> Saved
              </span>
            )}
          </div>
        </form>

        <div className="p-6 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-emerald-600" />
            <h3 className="font-semibold text-base">
              Security & Encryption Status
            </h3>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
              <Lock size={16} className="text-purple-600 shrink-0" />
              <div>
                <div className="font-semibold">AES-256-GCM Token Vault</div>
                <div className="text-slate-500">
                  Authenticated encryption for MCP tokens
                </div>
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
              <KeyRound size={16} className="text-emerald-600 shrink-0" />
              <div>
                <div className="font-semibold">
                  AI Engine:{" "}
                  {aiMode === "live" ? "Live Gemini API" : "Simulation Mode"}
                </div>
                <div className="text-slate-500">
                  {aiMode === "live"
                    ? "Using GEMINI_API_KEY from .env"
                    : "Set GEMINI_API_KEY in .env for live AI"}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
