"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutGrid,
  Sparkles,
  MessageSquare,
  Users,
  BookOpen,
  Megaphone,
  Workflow,
  CheckSquare,
  Brain,
  BarChart3,
  Plug,
  Settings,
  CreditCard,
  Sun,
  Moon,
  ArrowLeftRight,
  PanelLeftClose,
  PanelLeftOpen,
  Zap,
  ArrowRight,
  Menu,
} from "lucide-react";
import { useTheme } from "./ThemeProvider";
import { UserProfile } from "@/lib/types";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutGrid, color: "text-blue-600" },
  { href: "/agent", label: "AI Employee", icon: Sparkles, color: "text-purple-600" },
  { href: "/whatsapp", label: "WhatsApp Inbox", icon: MessageSquare, color: "text-emerald-600" },
  { href: "/customers", label: "Customers / CRM", icon: Users, color: "text-indigo-600" },
  { href: "/knowledge", label: "Knowledge Base", icon: BookOpen, color: "text-amber-600" },
  { href: "/campaigns", label: "Campaign Manager", icon: Megaphone, color: "text-rose-500" },
  { href: "/automations", label: "Automation Builder", icon: Workflow, color: "text-cyan-600" },
  { href: "/tasks", label: "Tasks & Follow-ups", icon: CheckSquare, color: "text-teal-600" },
  { href: "/memory", label: "Agent Memory", icon: Brain, color: "text-fuchsia-600" },
  { href: "/analytics", label: "Analytics", icon: BarChart3, color: "text-sky-600" },
  { href: "/integrations", label: "Integrations", icon: Plug, color: "text-emerald-600" },
  { href: "/settings", label: "Settings", icon: Settings, color: "text-slate-500" },
];

export function AppShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [aiMode, setAiMode] = useState<"live" | "simulation">("simulation");

  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user) {
          setUser(data.user);
          setAiMode(data.aiMode || "simulation");
        }
      })
      .catch(() => {});
  }, []);

  const isDemo = user?.id === "user-demo-1";

  const handleSwitchAccount = async () => {
    setSwitching(true);
    try {
      const target = isDemo ? "main" : "demo";
      const res = await fetch("/api/auth/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target }),
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
        window.location.reload();
      }
    } finally {
      setSwitching(false);
    }
  };

  /* Sign-out disabled while sign-in gate is commented out
  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };
  */
  void router;

  const initials = user?.name
    ? user.name
        .split(" ")
        .map((p) => p[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "OM";

  return (
    <div className="min-h-screen flex bg-[#f8fafc] dark:bg-[#0b0d14]">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen flex flex-col bg-white dark:bg-[#111420] border-r border-slate-200/80 dark:border-slate-800 transition-all duration-200 ${
          collapsed ? "w-[76px]" : "w-64"
        } ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
          <Link href="/" className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-9 h-9 rounded-xl gradient-brand flex items-center justify-center text-white shadow-md shadow-purple-500/20 shrink-0">
              <Zap size={18} fill="currentColor" />
            </div>
            {!collapsed && (
              <span className="font-bold text-lg tracking-tight text-slate-900 dark:text-white">
                UmiyaVoice<span className="text-purple-600">.ai</span>
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Toggle sidebar"
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const active = pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? "bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    size={18}
                    className={active ? "text-purple-600 dark:text-purple-400" : item.color}
                  />
                  {!collapsed && <span>{item.label}</span>}
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <Link
            href="/pricing"
            onClick={() => setMobileOpen(false)}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
              pathname.startsWith("/pricing")
                ? "bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60"
            }`}
          >
            <CreditCard size={18} className="text-purple-500 shrink-0" />
            {!collapsed && <span>Pricing Settings</span>}
          </Link>

          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg gradient-brand text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {initials}
                </div>
                {!collapsed && (
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {user?.name || "Loading..."}
                      </p>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                          isDemo
                            ? "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                            : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                        }`}
                      >
                        {isDemo ? "Demo" : "Main"}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      {user?.email || ""}
                    </p>
                  </div>
                )}
              </div>
            </div>
            {!collapsed && (
              <button
                type="button"
                disabled={switching}
                onClick={handleSwitchAccount}
                className="w-full py-1.5 px-2.5 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-purple-400 flex items-center justify-center gap-1.5 transition"
              >
                <ArrowLeftRight size={12} className="text-purple-600" />
                {switching
                  ? "Switching..."
                  : isDemo
                  ? "Switch to Main Account"
                  : "Switch to Demo Account"}
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 px-4 sm:px-6 bg-white/90 dark:bg-[#111420]/90 backdrop-blur border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>
            <h1 className="text-lg font-semibold text-slate-900 dark:text-white">
              {title}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-amber-500 dark:text-indigo-300 hover:scale-105 transition"
            >
              {theme === "light" ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-purple-600 dark:hover:text-purple-400 transition"
            >
              Landing Page <ArrowRight size={13} />
            </Link>

            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800"
              title={
                aiMode === "live"
                  ? "Connected to Gemini Live AI"
                  : "Running in Simulation Mode (add GEMINI_API_KEY in .env for live AI)"
              }
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              {aiMode === "live" ? "Sync Live" : "Sync Live"}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
