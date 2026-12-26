"use client";

import React, { useEffect, useState } from "react";
import { BarChart3, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AuditLogRecord } from "@/lib/types";

interface AnalyticsMetrics {
  totalCustomers: number;
  newCustomers: number;
  totalConversations: number;
  incomingMessages: number;
  outgoingMessages: number;
  aiHandled: number;
  humanHandled: number;
  interestedLeads: number;
  convertedLeads: number;
  conversionRate: number;
  totalCampaigns: number;
  campaignSent: number;
  campaignFailed: number;
  deliveryFailures: number;
  pendingTasks: number;
  completedTasks: number;
}

export default function AnalyticsPage() {
  const [metrics, setMetrics] = useState<AnalyticsMetrics | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);

  useEffect(() => {
    fetch("/api/analytics")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setMetrics(data.metrics);
          setAuditLogs(data.auditLogs || []);
        }
      });
  }, []);

  const cards = metrics
    ? [
        { label: "Total Customers", value: metrics.totalCustomers },
        { label: "New Customers", value: metrics.newCustomers },
        { label: "Interested Leads", value: metrics.interestedLeads },
        { label: "Conversion Rate", value: `${metrics.conversionRate}%` },
        { label: "WhatsApp Conversations", value: metrics.totalConversations },
        { label: "Incoming Messages", value: metrics.incomingMessages },
        { label: "Outgoing Messages", value: metrics.outgoingMessages },
        { label: "AI Handled Chats", value: metrics.aiHandled },
        { label: "Human Handled Chats", value: metrics.humanHandled },
        { label: "Campaigns Sent", value: metrics.campaignSent },
        { label: "Delivery Failures", value: metrics.deliveryFailures },
        { label: "Pending / Done Tasks", value: `${metrics.pendingTasks} / ${metrics.completedTasks}` },
      ]
    : [];

  return (
    <AppShell title="Analytics">
      <div className="mb-6">
        <h2 className="text-2xl font-bold">Workspace Analytics & Audit Logs</h2>
        <p className="text-sm text-slate-500">
          Live metrics computed directly from your workspace & Supabase records.
        </p>
      </div>

      {!metrics ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 animate-pulse">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800"
            />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {cards.map((c) => (
              <div
                key={c.label}
                className="p-5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800"
              >
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>{c.label}</span>
                  <BarChart3 size={14} className="text-purple-500" />
                </div>
                <div className="text-2xl font-bold mt-2">{c.value}</div>
              </div>
            ))}
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800">
            <div className="flex items-center gap-2 mb-4">
              <ShieldCheck size={16} className="text-emerald-600" />
              <h3 className="font-semibold text-base">Recent Audit Logs</h3>
            </div>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">
                No audit events recorded yet. Actions like CRM updates, tool
                calls, and WhatsApp sends will appear here.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="py-2.5 flex items-center justify-between gap-4"
                  >
                    <div>
                      <span className="font-mono font-semibold text-purple-600">
                        {log.action}
                      </span>{" "}
                      <span className="text-slate-500">
                        ({log.resourceType}
                        {log.resourceId ? `: ${log.resourceId}` : ""})
                      </span>
                    </div>
                    <span className="text-slate-400 shrink-0">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </AppShell>
  );
}
