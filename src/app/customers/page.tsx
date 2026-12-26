"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Users,
  Plus,
  Upload,
  Download,
  Search,
  ShieldCheck,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Modal } from "@/components/Modal";
import { CustomerRecord, LeadStatus } from "@/lib/types";

const LEAD_STATUSES: LeadStatus[] = [
  "New",
  "Contacted",
  "Interested",
  "Not Interested",
  "Follow-up Required",
  "Converted",
  "Lost",
  "Opted Out",
];

export default function CustomersPage() {
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [consentedCount, setConsentedCount] = useState(0);
  const [interestedCount, setInterestedCount] = useState(0);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [consentFilter, setConsentFilter] = useState("all");

  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [selected, setSelected] = useState<CustomerRecord | null>(null);

  // Add form
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [location, setLocation] = useState("");
  const [interests, setInterests] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState("Hinglish");
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [consentSource, setConsentSource] = useState("WhatsApp Opt-in");
  const [formError, setFormError] = useState("");

  // CSV Import
  const [csvText, setCsvText] = useState(
    "name,phone,email,location,preferredLanguage\n"
  );
  const [importMsg, setImportMsg] = useState("");

  const loadCustomers = useCallback(async () => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (statusFilter !== "All") params.set("status", statusFilter);
    if (consentFilter !== "all") params.set("consent", consentFilter);

    const res = await fetch(`/api/customers?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setCustomers(data.customers || []);
      setTotalCount(data.totalCount || 0);
      setConsentedCount(data.consentedCount || 0);
      setInterestedCount(data.interestedCount || 0);
    }
  }, [query, statusFilter, consentFilter]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    const res = await fetch("/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        phone,
        email,
        location,
        productInterests: interests
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        preferredLanguage,
        marketingConsent,
        consentSource: marketingConsent ? consentSource : undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFormError(data.error || "Could not add customer");
      return;
    }
    setAddOpen(false);
    setName("");
    setPhone("");
    setEmail("");
    setLocation("");
    setInterests("");
    setMarketingConsent(false);
    await loadCustomers();
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportMsg("");
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      setImportMsg("Please include a header row and at least 1 customer row.");
      return;
    }
    const rows = lines.slice(1).map((line) => {
      const [cName, cPhone, cEmail, cLoc, cLang] = line
        .split(",")
        .map((c) => c?.trim() || "");
      return {
        name: cName,
        phone: cPhone,
        email: cEmail || undefined,
        location: cLoc || undefined,
        preferredLanguage: cLang || "Hinglish",
      };
    });

    const res = await fetch("/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "import", rows }),
    });
    const data = await res.json();
    if (!res.ok) {
      setImportMsg(data.error || "Import failed");
      return;
    }
    setImportOpen(false);
    await loadCustomers();
  };

  const handleUpdateSelected = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const res = await fetch("/api/customers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: selected.id,
        leadStatus: selected.leadStatus,
        marketingConsent: selected.marketingConsent,
        assignedTo: selected.assignedTo || "",
        notes: selected.notes || "",
      }),
    });
    if (res.ok) {
      setSelected(null);
      await loadCustomers();
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/customers?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setSelected(null);
      await loadCustomers();
    }
  };

  const handleExportConsented = () => {
    const eligible = customers.filter(
      (c) => c.marketingConsent && c.leadStatus !== "Opted Out"
    );
    const header = "name,phone,email,location,leadStatus,preferredLanguage\n";
    const body = eligible
      .map(
        (c) =>
          `"${c.name}","${c.phone}","${c.email || ""}","${c.location || ""}","${c.leadStatus}","${c.preferredLanguage}"`
      )
      .join("\n");
    const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "umiyavoice_consented_customers.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell title="Customers / CRM">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold">Customer CRM</h2>
          <p className="text-sm text-slate-500">
            Manage leads, WhatsApp marketing consent, product interests, and
            human assignments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportConsented}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#131622] border border-slate-200 dark:border-slate-700 hover:bg-slate-50"
          >
            <Download size={14} /> Export Eligible CSV
          </button>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#131622] border border-slate-200 dark:border-slate-700 hover:bg-slate-50"
          >
            <Upload size={14} /> Import CSV
          </button>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white gradient-brand shadow-md"
          >
            <Plus size={15} /> Add Customer
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid sm:grid-cols-3 gap-4 mb-6">
        <div className="p-5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800">
          <div className="text-xs font-semibold text-slate-400 uppercase">
            Total Customers
          </div>
          <div className="text-2xl font-bold mt-1">{totalCount}</div>
        </div>
        <div className="p-5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800">
          <div className="text-xs font-semibold text-slate-400 uppercase">
            Marketing Consented
          </div>
          <div className="text-2xl font-bold mt-1 text-emerald-600">
            {consentedCount}
          </div>
        </div>
        <div className="p-5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800">
          <div className="text-xs font-semibold text-slate-400 uppercase">
            Interested Leads
          </div>
          <div className="text-2xl font-bold mt-1 text-purple-600">
            {interestedCount}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 mb-5 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, phone, location, or product interest..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-medium"
        >
          <option value="All">All Statuses</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={consentFilter}
          onChange={(e) => setConsentFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-medium"
        >
          <option value="all">All Consent</option>
          <option value="consented">Marketing Consented</option>
          <option value="no_consent">No Marketing Consent</option>
        </select>
      </div>

      {/* Customer Table */}
      <div className="rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
        {customers.length === 0 ? (
          <div className="p-12 text-center">
            <Users size={36} className="mx-auto text-slate-300 mb-3" />
            <h3 className="font-semibold text-sm">No customers found</h3>
            <p className="text-xs text-slate-500 mt-1">
              Add your first customer manually or import a CSV list to begin.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Phone</th>
                  <th className="px-4 py-3 font-semibold">Location</th>
                  <th className="px-4 py-3 font-semibold">Interests</th>
                  <th className="px-4 py-3 font-semibold">Lead Status</th>
                  <th className="px-4 py-3 font-semibold">Consent</th>
                  <th className="px-4 py-3 font-semibold">Language</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {customers.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => setSelected(c)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition"
                  >
                    <td className="px-4 py-3.5 font-semibold text-slate-900 dark:text-white">
                      {c.name}
                    </td>
                    <td className="px-4 py-3.5 font-mono">{c.phone}</td>
                    <td className="px-4 py-3.5 text-slate-500">
                      {c.location || "—"}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {c.productInterests.slice(0, 2).map((i) => (
                          <span
                            key={i}
                            className="px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 text-[11px]"
                          >
                            {i}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800">
                        {c.leadStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      {c.marketingConsent ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                          <ShieldCheck size={13} /> Consented
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-600 font-medium">
                          <ShieldAlert size={13} /> No Consent
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-slate-500">
                      {c.preferredLanguage}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Customer Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Customer"
        subtitle="Create a CRM record with explicit consent tracking."
      >
        <form onSubmit={handleAddCustomer} className="space-y-3.5">
          {formError && (
            <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs">
              {formError}
            </div>
          )}
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                WhatsApp Phone *
              </label>
              <input
                type="text"
                required
                placeholder="+919876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Location
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Product Interests (comma-separated)
              </label>
              <input
                type="text"
                placeholder="AC Servicing, Split AC"
                value={interests}
                onChange={(e) => setInterests(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Preferred Language
              </label>
              <select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              >
                <option value="Hinglish">Hinglish</option>
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
              </select>
            </div>
          </div>

          <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 space-y-2">
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={marketingConsent}
                onChange={(e) => setMarketingConsent(e.target.checked)}
              />
              Customer has given explicit WhatsApp marketing consent
            </label>
            {marketingConsent && (
              <input
                type="text"
                value={consentSource}
                onChange={(e) => setConsentSource(e.target.value)}
                placeholder="Consent source (e.g. WhatsApp Opt-in, Website Form)"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-xs font-semibold text-white gradient-brand"
            >
              Save Customer
            </button>
          </div>
        </form>
      </Modal>

      {/* Import CSV Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Customers from CSV"
        subtitle="Imported numbers always start with Marketing Consent = False."
      >
        <form onSubmit={handleImportCsv} className="space-y-3">
          {importMsg && (
            <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs">
              {importMsg}
            </div>
          )}
          <textarea
            rows={6}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-xs font-semibold text-white gradient-brand"
            >
              Import Rows
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Customer Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name || ""}
        subtitle={selected?.phone}
      >
        {selected && (
          <form onSubmit={handleUpdateSelected} className="space-y-3.5">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Lead Status
                </label>
                <select
                  value={selected.leadStatus}
                  onChange={(e) =>
                    setSelected({
                      ...selected,
                      leadStatus: e.target.value as LeadStatus,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                >
                  {LEAD_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Assigned Human Employee
                </label>
                <input
                  type="text"
                  value={selected.assignedTo || ""}
                  onChange={(e) =>
                    setSelected({ ...selected, assignedTo: e.target.value })
                  }
                  placeholder="e.g. Rahul"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={selected.marketingConsent}
                onChange={(e) =>
                  setSelected({
                    ...selected,
                    marketingConsent: e.target.checked,
                  })
                }
              />
              WhatsApp Marketing Consent Verified
            </label>

            <div>
              <label className="block text-xs font-semibold mb-1">Notes</label>
              <textarea
                rows={3}
                value={selected.notes || ""}
                onChange={(e) =>
                  setSelected({ ...selected, notes: e.target.value })
                }
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => handleDelete(selected.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 size={14} /> Delete
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-semibold text-white gradient-brand"
                >
                  Save Changes
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </AppShell>
  );
}
