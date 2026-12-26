"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Zap,
  Play,
  ShieldCheck,
  Sparkles,
  Clock,
  CheckCircle2,
  ArrowRight,
  Lock,
  Layers,
  BellRing,
  Sun,
  Moon,
} from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";

const SIMULATOR_SCENARIOS = [
  {
    id: "nda",
    label: "Draft NDA Response",
    prompt: "Gmail Urgent: 'We need to review and sign the NDA before onboarding contractors...'",
    output:
      "Drafted Reply to Legal Ops:\n\"Hi Legal Team, I have reviewed the contractor NDA and confirmed the clauses match our Q3 terms. Signed copy attached—ready to proceed with onboarding.\"",
  },
  {
    id: "whatsapp",
    label: "WhatsApp Smart Reminder",
    prompt: "John Carter: 'Hey, send me the pitch slides before our 5 PM call'",
    output:
      "Action Extracted:\n• Task: Send Pitch Slides to John Carter\n• Reminder Scheduled: Today, 4:45 PM\n• Status: Synced to Dashboard & Alerts",
  },
  {
    id: "domain",
    label: "Domain Expiry Alert",
    prompt: "Hostinger: 'Last chance to keep your domain aicareerguru.xyz'",
    output:
      "High Priority Alert Triggered:\n• Domain 'aicareerguru.xyz' requires immediate renewal.\n• Suggested Action: Open Hostinger registrar and renew for 1 year.",
  },
];

export default function LandingPage() {
  const { theme, toggleTheme } = useTheme();
  const [activeSim, setActiveSim] = useState(SIMULATOR_SCENARIOS[0]);

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-[#0b0d14] text-slate-900 dark:text-slate-100">
      {/* Navbar */}
      <header className="sticky top-0 z-30 bg-white/85 dark:bg-[#111420]/85 backdrop-blur border-b border-slate-200/70 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl gradient-brand flex items-center justify-center text-white shadow-md shadow-purple-500/20">
              <Zap size={18} fill="currentColor" />
            </div>
            <span className="font-bold text-lg tracking-tight">
              UmiyaVoice<span className="text-purple-600">.ai</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#features" className="hover:text-purple-600 transition">
              Features
            </a>
            <a href="#simulator" className="hover:text-purple-600 transition">
              Simulator
            </a>
            <a href="#how-it-works" className="hover:text-purple-600 transition">
              How it Works
            </a>
            <a href="#pricing" className="hover:text-purple-600 transition">
              Pricing
            </a>
            <a href="#faq" className="hover:text-purple-600 transition">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-amber-500 dark:text-indigo-300"
            >
              {theme === "light" ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            {/* Sign In commented out for direct dashboard access
            <Link
              href="/login"
              className="hidden sm:inline-flex text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-purple-600 px-3 py-2"
            >
              Sign In
            </Link>
            */}
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white gradient-brand shadow-md shadow-purple-500/25 hover:opacity-95 transition"
            >
              Dashboard
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="pt-14 pb-16 px-4 sm:px-6 max-w-6xl mx-auto text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border border-purple-200/70 dark:border-purple-800 mb-6">
          <Sparkles size={14} /> Powered by Gemini AI & Model Context Protocol (MCP)
        </div>

        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight max-w-4xl mx-auto">
          A unified cognitive layer for your{" "}
          <span className="bg-gradient-to-r from-purple-600 to-indigo-500 bg-clip-text text-transparent">
            workspace
          </span>
        </h1>
        <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
          Get automated digests, context-aware drafts, calendar conflict resolution,
          and smart reminders instantly across Gmail, WhatsApp, Slack, and more.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-semibold text-white gradient-brand shadow-lg shadow-purple-500/30 hover:opacity-95 transition"
          >
            Go to Dashboard <ArrowRight size={17} />
          </Link>
          <a
            href="#simulator"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-semibold bg-white dark:bg-[#131622] border border-slate-200 dark:border-slate-700 hover:border-purple-400 transition shadow-sm"
          >
            <Play size={15} className="text-purple-600" fill="currentColor" />{" "}
            Interactive Demo
          </a>
        </div>

        {/* Metrics strip */}
        <div className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm">
          <div>
            <div className="text-2xl sm:text-3xl font-extrabold">100k+</div>
            <div className="text-[11px] font-semibold tracking-wider text-slate-500 mt-1">
              DIGESTS PROCESSED
            </div>
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-extrabold">98.4%</div>
            <div className="text-[11px] font-semibold tracking-wider text-slate-500 mt-1">
              ACCURACY RATING
            </div>
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-extrabold">&lt; 1.2s</div>
            <div className="text-[11px] font-semibold tracking-wider text-slate-500 mt-1">
              LATENCY SPEED
            </div>
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-extrabold">AES-256</div>
            <div className="text-[11px] font-semibold tracking-wider text-slate-500 mt-1">
              E2E ENCRYPTION
            </div>
          </div>
        </div>

        {/* Browser Preview Mockup */}
        <div className="mt-12 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131622] shadow-2xl text-left">
          <div className="h-10 px-4 bg-slate-900 text-slate-400 flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            </div>
            <span className="font-mono text-[11px] text-slate-400">
              umiyavoice.ai/dashboard/overview
            </span>
            <span />
          </div>
          <div className="grid md:grid-cols-12 p-6 gap-6">
            <div className="md:col-span-4 space-y-4">
              <div className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                Connected Accounts
              </div>
              {[
                { name: "Gmail", status: "Syncing", ok: true },
                { name: "WhatsApp", status: "Syncing", ok: true },
                { name: "Telegram", status: "Syncing", ok: true },
                { name: "Outlook", status: "Paused", ok: false },
              ].map((acc) => (
                <div
                  key={acc.name}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-sm"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        acc.ok ? "bg-emerald-500" : "bg-rose-400"
                      }`}
                    />
                    {acc.name}
                  </span>
                  <span className="text-xs text-slate-500">{acc.status}</span>
                </div>
              ))}
            </div>

            <div className="md:col-span-8 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-lg">Daily Briefing</h3>
                  <p className="text-xs text-slate-500">
                    Personalized agent briefings synced live
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-lg text-xs font-medium bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300">
                    5 Critical Notifications
                  </span>
                  <span className="px-3 py-1 rounded-lg text-xs font-medium bg-emerald-950 text-emerald-300">
                    Agent Active
                  </span>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-emerald-600">
                      ● WhatsApp Smart Reminder
                    </span>
                    <span className="text-slate-400">2m ago</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    &ldquo;Hey, send me the slides before our 5 PM call&rdquo; - John
                  </p>
                  <div className="p-2.5 rounded-lg bg-purple-50 dark:bg-purple-950/40 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold">
                        Send Pitch Slides to John
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Today, 4:45 PM (Reminder Set)
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[11px] font-medium">
                      Synced
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-rose-500">
                      ● Gmail Urgent Action
                    </span>
                    <span className="text-slate-400">14m ago</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    &ldquo;We need to review and sign the NDA before onboarding the
                    contractors...&rdquo;
                  </p>
                  <div className="flex items-center gap-2">
                    <a
                      href="#simulator"
                      className="flex-1 text-center py-2 rounded-lg text-xs font-semibold text-white gradient-brand"
                    >
                      Draft NDA Response
                    </a>
                    <span className="px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700">
                      Forward NDA
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section id="features" className="py-16 px-4 sm:px-6 max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <div className="text-xs font-bold tracking-widest text-purple-600 uppercase">
            Core Capabilities
          </div>
          <h2 className="text-3xl font-bold mt-2">
            Everything your workspace needs, unified
          </h2>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              icon: Sparkles,
              title: "AI Personal Agent",
              desc: "Ask questions across all connected emails and chats, generate structured tables, and draft context-aware replies.",
            },
            {
              icon: Layers,
              title: "MCP Tool Integrations",
              desc: "Connect Gmail, WhatsApp, Slack, Outlook, Discord, LinkedIn, and Telegram with inspectable MCP tool schemas.",
            },
            {
              icon: BellRing,
              title: "Real-Time Smart Alerts",
              desc: "Monitor domain renewals, suspicious sign-ins, and urgent client requests with custom trigger rules.",
            },
            {
              icon: Clock,
              title: "Custom Intelligence Briefings",
              desc: "Schedule daily or weekly executive digests filtered by app, category, and priority level.",
            },
            {
              icon: ShieldCheck,
              title: "Hardened Web Security",
              desc: "HMAC-signed HTTP-only sessions, scrypt password hashing, CSP headers, rate limiting, and CSRF origin checks.",
            },
            {
              icon: Lock,
              title: "AES-256-GCM Encryption",
              desc: "Integration secrets and API tokens are encrypted at rest with authenticated AES-256-GCM.",
            },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="p-6 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md transition"
              >
                <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 flex items-center justify-center mb-4">
                  <Icon size={20} />
                </div>
                <h3 className="font-semibold text-lg">{f.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                  {f.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive Simulator */}
      <section id="simulator" className="py-16 px-4 sm:px-6 max-w-5xl mx-auto">
        <div className="rounded-3xl bg-white dark:bg-[#131622] border border-slate-200 dark:border-slate-800 p-6 sm:p-10 shadow-xl">
          <div className="text-center mb-8">
            <span className="text-xs font-bold tracking-widest text-purple-600 uppercase">
              Interactive Simulator
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold mt-2">
              Test UmiyaVoice Cognitive Routing
            </h2>
          </div>

          <div className="flex flex-wrap justify-center gap-3 mb-6">
            {SIMULATOR_SCENARIOS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveSim(s)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition ${
                  activeSim.id === s.id
                    ? "text-white gradient-brand shadow-md"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-400 uppercase mb-2">
                Incoming Event
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300">
                {activeSim.prompt}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200/70 dark:border-purple-900">
              <div className="text-xs font-semibold text-purple-600 uppercase mb-2">
                UmiyaVoice AI Output
              </div>
              <pre className="text-sm whitespace-pre-wrap font-sans text-slate-800 dark:text-slate-200">
                {activeSim.output}
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-14 px-4 sm:px-6 max-w-5xl mx-auto">
        <h2 className="text-2xl sm:text-3xl font-bold text-center mb-10">
          How it Works
        </h2>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              step: "01",
              title: "Connect Channels",
              desc: "Link Gmail, WhatsApp, Slack, or Outlook via secure MCP configurations.",
            },
            {
              step: "02",
              title: "Configure Rules & Briefings",
              desc: "Set custom alert rules and scheduled intelligence digests.",
            },
            {
              step: "03",
              title: "Act with One Click",
              desc: "Review AI summaries, draft replies, and resolve tasks from one dashboard.",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="p-6 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200 dark:border-slate-800"
            >
              <span className="text-xs font-bold text-purple-600">
                STEP {item.step}
              </span>
              <h3 className="font-semibold text-lg mt-2">{item.title}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-14 px-4 sm:px-6 max-w-5xl mx-auto">
        <h2 className="text-2xl sm:text-3xl font-bold text-center mb-10">
          Simple, Transparent Pricing
        </h2>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              name: "Starter",
              price: "$0",
              features: ["2 Connected Apps", "Daily Briefings", "Simulation Mode"],
              highlight: false,
            },
            {
              name: "Pro",
              price: "$19/mo",
              features: [
                "Unlimited MCP Integrations",
                "Real-time Gemini AI Agent",
                "Custom Alert Rules",
              ],
              highlight: true,
            },
            {
              name: "Enterprise",
              price: "$49/mo",
              features: [
                "Dedicated AES-256 Vault",
                "Team Workspaces",
                "Priority SLA & Audit Logs",
              ],
              highlight: false,
            },
          ].map((plan) => (
            <div
              key={plan.name}
              className={`p-6 rounded-2xl border ${
                plan.highlight
                  ? "border-purple-500 bg-white dark:bg-[#131622] shadow-xl"
                  : "border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131622]"
              }`}
            >
              <div className="font-semibold text-lg">{plan.name}</div>
              <div className="text-3xl font-extrabold mt-2">{plan.price}</div>
              <ul className="mt-5 space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-emerald-500" />
                    {feat}
                  </li>
                ))}
              </ul>
              <Link
                href="/signup"
                className={`mt-6 block text-center py-2.5 rounded-xl text-sm font-semibold ${
                  plan.highlight
                    ? "text-white gradient-brand"
                    : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200"
                }`}
              >
                Get Started
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-14 px-4 sm:px-6 max-w-3xl mx-auto">
        <h2 className="text-2xl font-bold text-center mb-8">
          Frequently Asked Questions
        </h2>
        <div className="space-y-4">
          {[
            {
              q: "How does Simulation Mode work?",
              a: "If you leave external API keys blank in .env, UmiyaVoice.ai automatically runs in Simulation Mode with realistic sample data so you can explore every feature immediately.",
            },
            {
              q: "How is my data secured?",
              a: "Sessions use HMAC-SHA256 signed HTTP-only cookies, passwords use scrypt with random salts, and integration tokens are encrypted with AES-256-GCM.",
            },
          ].map((item) => (
            <div
              key={item.q}
              className="p-5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200 dark:border-slate-800"
            >
              <h3 className="font-semibold text-sm">{item.q}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </section>

      <footer className="py-8 border-t border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} UmiyaVoice.ai — Unified Cognitive Workspace
      </footer>
    </div>
  );
}
