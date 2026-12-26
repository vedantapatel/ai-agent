"use client";

import React from "react";
import {
  Mail,
  MessageCircle,
  Hash,
  Calendar,
  Gamepad2,
  Briefcase,
  Send,
} from "lucide-react";
import { IntegrationId } from "@/lib/types";

const CONFIG: Record<
  IntegrationId,
  { label: string; bg: string; text: string; Icon: React.ElementType }
> = {
  gmail: {
    label: "Gmail",
    bg: "bg-red-50 dark:bg-red-950/50 border-red-200/70 dark:border-red-900",
    text: "text-red-600 dark:text-red-400",
    Icon: Mail,
  },
  whatsapp: {
    label: "WhatsApp",
    bg: "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/70 dark:border-emerald-900",
    text: "text-emerald-600 dark:text-emerald-400",
    Icon: MessageCircle,
  },
  slack: {
    label: "Slack",
    bg: "bg-fuchsia-50 dark:bg-fuchsia-950/50 border-fuchsia-200/70 dark:border-fuchsia-900",
    text: "text-fuchsia-600 dark:text-fuchsia-400",
    Icon: Hash,
  },
  outlook: {
    label: "Outlook",
    bg: "bg-sky-50 dark:bg-sky-950/50 border-sky-200/70 dark:border-sky-900",
    text: "text-sky-600 dark:text-sky-400",
    Icon: Calendar,
  },
  discord: {
    label: "Discord",
    bg: "bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200/70 dark:border-indigo-900",
    text: "text-indigo-600 dark:text-indigo-400",
    Icon: Gamepad2,
  },
  linkedin: {
    label: "LinkedIn",
    bg: "bg-blue-50 dark:bg-blue-950/50 border-blue-200/70 dark:border-blue-900",
    text: "text-blue-600 dark:text-blue-400",
    Icon: Briefcase,
  },
  telegram: {
    label: "Telegram",
    bg: "bg-cyan-50 dark:bg-cyan-950/50 border-cyan-200/70 dark:border-cyan-900",
    text: "text-cyan-600 dark:text-cyan-400",
    Icon: Send,
  },
};

export function AppIcon({
  id,
  size = "md",
}: {
  id: IntegrationId;
  size?: "sm" | "md" | "lg";
}) {
  const item = CONFIG[id];
  const Icon = item.Icon;
  const dims =
    size === "sm"
      ? "w-7 h-7 rounded-lg"
      : size === "lg"
      ? "w-12 h-12 rounded-2xl"
      : "w-9 h-9 rounded-xl";
  const iconSize = size === "sm" ? 14 : size === "lg" ? 22 : 17;

  return (
    <div
      className={`inline-flex items-center justify-center border ${item.bg} ${item.text} ${dims} shrink-0`}
    >
      <Icon size={iconSize} />
    </div>
  );
}

export function AppPill({ id }: { id: IntegrationId }) {
  const item = CONFIG[id];
  const Icon = item.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${item.bg} ${item.text}`}
    >
      <Icon size={12} />
      {item.label}
    </span>
  );
}
