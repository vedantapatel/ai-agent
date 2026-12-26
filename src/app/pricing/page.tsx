"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Search, Trash2, Tag } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Modal } from "@/components/Modal";
import { ProductRecord } from "@/lib/types";

export default function PricingCataloguePage() {
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [q, setQ] = useState("");
  const [availFilter, setAvailFilter] = useState("all");
  const [addOpen, setAddOpen] = useState(false);

  const [name, setName] = useState("");
  const [model, setModel] = useState("");
  const [capacity, setCapacity] = useState("");
  const [description, setDescription] = useState("");
  const [sellingPrice, setSellingPrice] = useState("0");
  const [serviceCharges, setServiceCharges] = useState("0");
  const [installationCharges, setInstallationCharges] = useState("0");
  const [discountRules, setDiscountRules] = useState("");
  const [available, setAvailable] = useState(true);

  const loadProducts = useCallback(async () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (availFilter !== "all") params.set("available", availFilter);
    const res = await fetch(`/api/pricing?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setProducts(data.products || []);
    }
  }, [q, availFilter]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/pricing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        model,
        capacity,
        description,
        sellingPrice: Number(sellingPrice),
        serviceCharges: Number(serviceCharges),
        installationCharges: Number(installationCharges),
        discountRules,
        available,
      }),
    });
    if (res.ok) {
      setAddOpen(false);
      setName("");
      setModel("");
      setCapacity("");
      setDescription("");
      setSellingPrice("0");
      setServiceCharges("0");
      setInstallationCharges("0");
      setDiscountRules("");
      await loadProducts();
    }
  };

  const toggleAvailable = async (p: ProductRecord) => {
    await fetch("/api/pricing", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: p.id, available: !p.available }),
    });
    await loadProducts();
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/pricing?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await loadProducts();
  };

  return (
    <AppShell title="Pricing Settings">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold">Product & Service Pricing</h2>
          <p className="text-sm text-slate-500">
            Official catalogue prices, service charges, installation fees, and
            discount rules used by your AI Employee.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white gradient-brand shadow-md"
        >
          <Plus size={15} /> Add Product / Service
        </button>
      </div>

      <div className="p-4 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 mb-5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search product name, model, or capacity..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
          />
        </div>
        <select
          value={availFilter}
          onChange={(e) => setAvailFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
        >
          <option value="all">All Products</option>
          <option value="yes">Available Only</option>
          <option value="no">Unavailable Only</option>
        </select>
      </div>

      {products.length === 0 ? (
        <div className="p-12 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 text-center">
          <Tag size={36} className="mx-auto text-slate-300 mb-3" />
          <h3 className="font-semibold text-sm">No products or services yet</h3>
          <p className="text-xs text-slate-500 mt-1">
            Add your AC models, servicing rates, and installation charges so the
            AI Employee quotes accurate prices.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Product / Model</th>
                  <th className="px-4 py-3">Capacity</th>
                  <th className="px-4 py-3">Selling Price</th>
                  <th className="px-4 py-3">Service</th>
                  <th className="px-4 py-3">Installation</th>
                  <th className="px-4 py-3">Discounts</th>
                  <th className="px-4 py-3">Availability</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{p.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {p.model}
                      </div>
                    </td>
                    <td className="px-4 py-3">{p.capacity || "—"}</td>
                    <td className="px-4 py-3 font-semibold">
                      ₹{p.sellingPrice.toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      ₹{p.serviceCharges.toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      ₹{p.installationCharges.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {p.discountRules || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleAvailable(p)}
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          p.available
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {p.available ? "Available" : "Unavailable"}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleDelete(p.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Product / Service Pricing"
      >
        <form onSubmit={handleAdd} className="space-y-3">
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Product Name *
              </label>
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
                Model *
              </label>
              <input
                type="text"
                required
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Capacity
              </label>
              <input
                type="text"
                placeholder="1.5 Ton"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Selling Price (₹)
              </label>
              <input
                type="number"
                min="0"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Service Charges (₹)
              </label>
              <input
                type="number"
                min="0"
                value={serviceCharges}
                onChange={(e) => setServiceCharges(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Installation Charges (₹)
              </label>
              <input
                type="number"
                min="0"
                value={installationCharges}
                onChange={(e) => setInstallationCharges(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Discount Rules
            </label>
            <input
              type="text"
              placeholder="e.g. 10% off on AMC"
              value={discountRules}
              onChange={(e) => setDiscountRules(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={available}
              onChange={(e) => setAvailable(e.target.checked)}
            />
            Product / Service Available
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-xs font-semibold text-white gradient-brand"
            >
              Save Product
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
