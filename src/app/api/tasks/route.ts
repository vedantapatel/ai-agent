import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, verifyCsrfOrigin } from "@/lib/auth";
import { appendAuditLog, getWorkspace, saveWorkspace } from "@/lib/store";
import { TaskRecord } from "@/lib/types";

const createTaskSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().max(1000).optional(),
  customerId: z.string().optional(),
  customerName: z.string().optional(),
  priority: z.enum(["High", "Medium", "Low"]).optional(),
  dueAt: z.string().optional(),
  assignedTo: z.string().max(80).optional(),
});

const patchTaskSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["Pending", "In Progress", "Completed", "Cancelled"]).optional(),
  priority: z.enum(["High", "Medium", "Low"]).optional(),
  title: z.string().trim().min(2).max(200).optional(),
  dueAt: z.string().optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const ws = getWorkspace(user.id);
  return NextResponse.json({
    tasks: ws.tasks || [],
    customers: ws.customers || [],
  });
}

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = createTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid task payload" }, { status: 400 });
  }

  const ws = getWorkspace(user.id);
  if (!ws.tasks) ws.tasks = [];

  const task: TaskRecord = {
    id: "task-" + crypto.randomUUID().slice(0, 8),
    customerId: parsed.data.customerId || undefined,
    customerName: parsed.data.customerName || undefined,
    title: parsed.data.title,
    description: parsed.data.description,
    status: "Pending",
    priority: parsed.data.priority || "Medium",
    dueAt: parsed.data.dueAt || undefined,
    assignedTo: parsed.data.assignedTo || undefined,
    createdBy: user.name,
    createdAt: new Date().toISOString(),
  };

  ws.tasks.unshift(task);
  saveWorkspace(user.id, ws);
  appendAuditLog(user.id, {
    actorId: user.id,
    action: "task_created",
    resourceType: "task",
    resourceId: task.id,
  });

  return NextResponse.json({ task }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = patchTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid task update" }, { status: 400 });
  }

  const ws = getWorkspace(user.id);
  const task = (ws.tasks || []).find((t) => t.id === parsed.data.id);
  if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  if (parsed.data.status) task.status = parsed.data.status;
  if (parsed.data.priority) task.priority = parsed.data.priority;
  if (parsed.data.title) task.title = parsed.data.title;
  if (parsed.data.dueAt !== undefined) task.dueAt = parsed.data.dueAt;

  saveWorkspace(user.id, ws);
  return NextResponse.json({ task });
}

export async function DELETE(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Task id required" }, { status: 400 });

  const ws = getWorkspace(user.id);
  ws.tasks = (ws.tasks || []).filter((t) => t.id !== id);
  saveWorkspace(user.id, ws);
  return NextResponse.json({ ok: true });
}
