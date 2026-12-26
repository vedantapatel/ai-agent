"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckSquare, Plus, Check, Trash2, Clock } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Modal } from "@/components/Modal";
import { CustomerRecord, PriorityLevel, TaskRecord } from "@/lib/types";

export default function TasksPage() {
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [tab, setTab] = useState<"all" | "pending" | "completed" | "overdue">(
    "all"
  );
  const [createOpen, setCreateOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<PriorityLevel>("Medium");
  const [dueAt, setDueAt] = useState("");
  const [customerId, setCustomerId] = useState("");

  const loadTasks = useCallback(async () => {
    const res = await fetch("/api/tasks");
    if (res.ok) {
      const data = await res.json();
      setTasks(data.tasks || []);
      setCustomers(data.customers || []);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cust = customers.find((c) => c.id === customerId);
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        description,
        priority,
        dueAt: dueAt || undefined,
        customerId: cust?.id,
        customerName: cust?.name,
      }),
    });
    if (res.ok) {
      setCreateOpen(false);
      setTitle("");
      setDescription("");
      setDueAt("");
      setCustomerId("");
      await loadTasks();
    }
  };

  const toggleComplete = async (t: TaskRecord) => {
    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: t.id,
        status: t.status === "Completed" ? "Pending" : "Completed",
      }),
    });
    await loadTasks();
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/tasks?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await loadTasks();
  };

  const now = Date.now();
  const filtered = tasks.filter((t) => {
    if (tab === "pending") return t.status === "Pending";
    if (tab === "completed") return t.status === "Completed";
    if (tab === "overdue") {
      return (
        t.status !== "Completed" &&
        Boolean(t.dueAt) &&
        Date.parse(t.dueAt!) < now
      );
    }
    return true;
  });

  return (
    <AppShell title="Tasks & Follow-ups">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold">Tasks & Follow-ups</h2>
          <p className="text-sm text-slate-500">
            Track AI-created and manual customer follow-up tasks.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white gradient-brand shadow-md"
        >
          <Plus size={15} /> Create Task
        </button>
      </div>

      <div className="flex flex-wrap gap-2 mb-5">
        {(["all", "pending", "completed", "overdue"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold capitalize transition ${
              tab === t
                ? "text-white gradient-brand"
                : "bg-white dark:bg-[#131622] border border-slate-200 dark:border-slate-800"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="p-12 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 text-center">
          <CheckSquare size={36} className="mx-auto text-slate-300 mb-3" />
          <h3 className="font-semibold text-sm">No tasks in this view</h3>
          <p className="text-xs text-slate-500 mt-1">
            Create a follow-up task manually or ask your AI Employee to create
            one.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((task) => (
            <div
              key={task.id}
              className="p-4 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => toggleComplete(task)}
                  className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center ${
                    task.status === "Completed"
                      ? "bg-emerald-600 border-emerald-600 text-white"
                      : "border-slate-300 dark:border-slate-600"
                  }`}
                >
                  {task.status === "Completed" && <Check size={12} />}
                </button>
                <div>
                  <div
                    className={`font-semibold text-sm ${
                      task.status === "Completed"
                        ? "line-through text-slate-400"
                        : ""
                    }`}
                  >
                    {task.title}
                  </div>
                  {task.description && (
                    <p className="text-xs text-slate-500 mt-0.5">
                      {task.description}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px]">
                    <span className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 font-semibold">
                      {task.priority}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
                      By: {task.createdBy}
                    </span>
                    {task.customerName && (
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                        Customer: {task.customerName}
                      </span>
                    )}
                    {task.dueAt && (
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <Clock size={11} />{" "}
                        {new Date(task.dueAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleDelete(task.id)}
                className="p-2 rounded-lg text-slate-400 hover:text-rose-600"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Follow-up Task"
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1">Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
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
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Due Date
              </label>
              <input
                type="date"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Customer
              </label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              >
                <option value="">None</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-xs font-semibold text-white gradient-brand"
            >
              Save Task
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
