import crypto from "crypto";
import { z } from "zod";
import { appendAuditLog, getWorkspace, saveWorkspace } from "./store";
import { supabaseAdminFetch, isSupabaseAdminConfigured } from "./supabase-server";
import { CustomerRecord, LeadStatus, TaskRecord } from "./types";
import {
  fetchAndSyncApprovedTemplates,
  send_whatsapp_message,
} from "./whatsapp";

export interface ToolDeclaration {
  name: string;
  description: string;
  parameters: {
    type: "OBJECT";
    properties: Record<string, unknown>;
    required?: string[];
  };
}

export const AGENT_TOOL_DECLARATIONS: ToolDeclaration[] = [
  {
    name: "search_customers",
    description:
      "Search customers in the CRM by name, phone, location, product interest, lead status, or marketing consent.",
    parameters: {
      type: "OBJECT",
      properties: {
        query: {
          type: "STRING",
          description: "Search keyword (name, phone, location, or product interest)",
        },
        leadStatus: {
          type: "STRING",
          description:
            "Filter by lead status: New, Contacted, Interested, Not Interested, Follow-up Required, Converted, Lost, Opted Out",
        },
        marketingConsent: {
          type: "BOOLEAN",
          description: "Filter by WhatsApp marketing consent status",
        },
        limit: {
          type: "INTEGER",
          description: "Maximum number of customers to return (1-50)",
        },
      },
    },
  },
  {
    name: "get_customer_details",
    description: "Get full CRM details for a specific customer by ID or phone number.",
    parameters: {
      type: "OBJECT",
      properties: {
        customerId: { type: "STRING", description: "Customer ID" },
        phone: { type: "STRING", description: "Customer WhatsApp phone number" },
      },
    },
  },
  {
    name: "create_customer",
    description: "Create a new customer record in the CRM.",
    parameters: {
      type: "OBJECT",
      properties: {
        name: { type: "STRING", description: "Customer full name" },
        phone: { type: "STRING", description: "WhatsApp phone number" },
        email: { type: "STRING", description: "Customer email" },
        location: { type: "STRING", description: "City or area" },
        productInterests: {
          type: "ARRAY",
          items: { type: "STRING" },
          description: "List of product or service interests",
        },
        preferredLanguage: {
          type: "STRING",
          description: "Preferred language (English, Hindi, Hinglish)",
        },
      },
      required: ["name", "phone"],
    },
  },
  {
    name: "create_followup_task",
    description:
      "Create a real follow-up task in the workspace task list, optionally linked to a customer.",
    parameters: {
      type: "OBJECT",
      properties: {
        title: { type: "STRING", description: "Short task title" },
        description: { type: "STRING", description: "Detailed task description" },
        customerId: { type: "STRING", description: "Optional customer ID" },
        customerName: { type: "STRING", description: "Optional customer name" },
        priority: {
          type: "STRING",
          description: "Priority: High, Medium, or Low",
        },
        dueAt: { type: "STRING", description: "Optional ISO date/time string" },
      },
      required: ["title"],
    },
  },
  {
    name: "list_tasks",
    description: "List existing follow-up tasks in the workspace.",
    parameters: {
      type: "OBJECT",
      properties: {
        status: {
          type: "STRING",
          description: "Filter by status: Pending, In Progress, Completed, Cancelled",
        },
        limit: { type: "INTEGER", description: "Max tasks to return" },
      },
    },
  },
  {
    name: "search_knowledge_base",
    description:
      "Search company knowledge base, product catalogue, service manuals, and business policies.",
    parameters: {
      type: "OBJECT",
      properties: {
        query: { type: "STRING", description: "Search query for company info/products" },
      },
      required: ["query"],
    },
  },
  {
    name: "get_recent_conversations",
    description:
      "Fetch recent WhatsApp and workspace conversations or briefing items.",
    parameters: {
      type: "OBJECT",
      properties: {
        limit: { type: "INTEGER", description: "Number of recent items to return" },
      },
    },
  },
  {
    name: "list_whatsapp_templates",
    description:
      "List approved Meta WhatsApp templates (name, category, language, body text, variable count) to select the right template for a customer or campaign.",
    parameters: {
      type: "OBJECT",
      properties: {
        syncFromMeta: {
          type: "BOOLEAN",
          description: "If true, fetches fresh approved templates from Meta Cloud API",
        },
      },
    },
  },
  {
    name: "send_whatsapp_message",
    description:
      "Prepare or send a WhatsApp message to a phone number via Meta WhatsApp Cloud API. Checks consent, 24h window, template requirement, and creates an owner approval request before dispatching.",
    parameters: {
      type: "OBJECT",
      properties: {
        phoneNumber: {
          type: "STRING",
          description: "Recipient WhatsApp number with country code (e.g. 919876543210)",
        },
        message: {
          type: "STRING",
          description: "Exact message text to send",
        },
        customerId: {
          type: "STRING",
          description: "Optional CRM customer ID",
        },
        templateName: {
          type: "STRING",
          description: "Optional approved Meta template name (e.g. hello_world)",
        },
      },
      required: ["phoneNumber", "message"],
    },
  },
];

const searchCustomersSchema = z.object({
  query: z.string().max(120).optional(),
  leadStatus: z
    .enum([
      "New",
      "Contacted",
      "Interested",
      "Not Interested",
      "Follow-up Required",
      "Converted",
      "Lost",
      "Opted Out",
    ])
    .optional(),
  marketingConsent: z.boolean().optional(),
  limit: z.number().int().min(1).max(50).optional(),
});

const getCustomerSchema = z.object({
  customerId: z.string().max(100).optional(),
  phone: z.string().max(40).optional(),
});

const createCustomerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(6).max(30),
  email: z.string().max(150).optional(),
  location: z.string().max(120).optional(),
  productInterests: z.array(z.string().max(80)).max(20).optional(),
  preferredLanguage: z.string().max(40).optional(),
});

const createTaskSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().max(1000).optional(),
  customerId: z.string().max(100).optional(),
  customerName: z.string().max(120).optional(),
  priority: z.enum(["High", "Medium", "Low"]).optional(),
  dueAt: z.string().max(60).optional(),
});

const listTasksSchema = z.object({
  status: z.enum(["Pending", "In Progress", "Completed", "Cancelled"]).optional(),
  limit: z.number().int().min(1).max(50).optional(),
});

const searchKbSchema = z.object({
  query: z.string().trim().min(1).max(300),
});

const recentConvSchema = z.object({
  limit: z.number().int().min(1).max(30).optional(),
});

const sendWhatsAppSchema = z.object({
  phoneNumber: z.string().trim().min(10).max(25),
  message: z.string().trim().min(1).max(2000),
  customerId: z.string().max(100).optional(),
  templateName: z.string().max(100).optional(),
});

export interface ToolExecutionResult {
  name: string;
  ok: boolean;
  result: unknown;
}

export async function executeAgentTool(
  userId: string,
  name: string,
  rawArgs: unknown
): Promise<ToolExecutionResult> {
  const ws = getWorkspace(userId);

  try {
    if (name === "search_customers") {
      const args = searchCustomersSchema.parse(rawArgs || {});
      let customers: CustomerRecord[] = ws.customers || [];

      if (isSupabaseAdminConfigured()) {
        const { data } = await supabaseAdminFetch<Array<Record<string, unknown>>>(
          `customers?select=*&order=created_at.desc&limit=${args.limit || 20}`
        );
        if (Array.isArray(data) && data.length > 0) {
          customers = data.map((row) => ({
            id: String(row.id),
            name: String(row.name),
            phone: String(row.phone),
            email: row.email ? String(row.email) : undefined,
            location: row.location ? String(row.location) : undefined,
            tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
            productInterests: Array.isArray(row.product_interests)
              ? row.product_interests.map(String)
              : [],
            serviceRequirements: row.service_requirements
              ? String(row.service_requirements)
              : undefined,
            leadStatus: (row.lead_status as LeadStatus) || "New",
            marketingConsent: Boolean(row.marketing_consent),
            preferredLanguage: String(row.preferred_language || "Hinglish"),
            createdAt: String(row.created_at),
            updatedAt: String(row.updated_at),
          }));
        }
      }

      const q = args.query?.toLowerCase() || "";
      const filtered = customers
        .filter((c) => {
          if (args.leadStatus && c.leadStatus !== args.leadStatus) return false;
          if (
            typeof args.marketingConsent === "boolean" &&
            c.marketingConsent !== args.marketingConsent
          ) {
            return false;
          }
          if (q) {
            const hay = [
              c.name,
              c.phone,
              c.location || "",
              c.serviceRequirements || "",
              ...c.tags,
              ...c.productInterests,
            ]
              .join(" ")
              .toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        })
        .slice(0, args.limit || 20);

      appendAuditLog(userId, {
        actorId: userId,
        action: "ai_tool_search_customers",
        resourceType: "customer",
        metadata: { count: filtered.length, query: args.query || null },
      });

      return {
        name,
        ok: true,
        result: {
          count: filtered.length,
          source: isSupabaseAdminConfigured() ? "supabase_and_workspace" : "workspace_crm",
          customers: filtered,
        },
      };
    }

    if (name === "get_customer_details") {
      const args = getCustomerSchema.parse(rawArgs || {});
      const customer = (ws.customers || []).find(
        (c) =>
          (args.customerId && c.id === args.customerId) ||
          (args.phone && c.phone === args.phone)
      );
      return {
        name,
        ok: true,
        result: customer ? { found: true, customer } : { found: false },
      };
    }

    if (name === "create_customer") {
      const args = createCustomerSchema.parse(rawArgs || {});
      if (!ws.customers) ws.customers = [];
      const phone = args.phone.replace(/\s+/g, "");
      if (ws.customers.some((c) => c.phone === phone)) {
        return {
          name,
          ok: false,
          result: { error: "Customer with this phone already exists" },
        };
      }
      const now = new Date().toISOString();
      const created: CustomerRecord = {
        id: "cust-" + crypto.randomUUID().slice(0, 8),
        name: args.name,
        phone,
        email: args.email,
        location: args.location,
        tags: ["AI Created"],
        productInterests: args.productInterests || [],
        leadStatus: "New",
        marketingConsent: false,
        preferredLanguage: args.preferredLanguage || "Hinglish",
        createdAt: now,
        updatedAt: now,
      };
      ws.customers.unshift(created);
      saveWorkspace(userId, ws);
      appendAuditLog(userId, {
        actorId: userId,
        action: "ai_tool_create_customer",
        resourceType: "customer",
        resourceId: created.id,
      });
      return { name, ok: true, result: { customer: created } };
    }

    if (name === "create_followup_task") {
      const args = createTaskSchema.parse(rawArgs || {});
      if (!ws.tasks) ws.tasks = [];
      const task: TaskRecord = {
        id: "task-" + crypto.randomUUID().slice(0, 8),
        customerId: args.customerId,
        customerName: args.customerName,
        title: args.title,
        description: args.description,
        status: "Pending",
        priority: args.priority || "Medium",
        dueAt: args.dueAt,
        createdBy: "AI Employee",
        createdAt: new Date().toISOString(),
      };
      ws.tasks.unshift(task);
      saveWorkspace(userId, ws);

      if (isSupabaseAdminConfigured()) {
        await supabaseAdminFetch("tasks", {
          method: "POST",
          body: JSON.stringify({
            title: task.title,
            description: task.description || null,
            status: task.status,
            priority: task.priority,
            created_by: "AI Employee",
          }),
        });
      }

      appendAuditLog(userId, {
        actorId: userId,
        action: "ai_tool_create_task",
        resourceType: "task",
        resourceId: task.id,
      });

      return { name, ok: true, result: { created: true, task } };
    }

    if (name === "list_tasks") {
      const args = listTasksSchema.parse(rawArgs || {});
      const tasks = (ws.tasks || [])
        .filter((t) => !args.status || t.status === args.status)
        .slice(0, args.limit || 20);
      return { name, ok: true, result: { count: tasks.length, tasks } };
    }

    if (name === "search_knowledge_base") {
      const args = searchKbSchema.parse(rawArgs || {});
      if (isSupabaseAdminConfigured()) {
        const { data } = await supabaseAdminFetch<Array<Record<string, unknown>>>(
          `document_chunks?select=content&limit=5`
        );
        if (Array.isArray(data) && data.length > 0) {
          return {
            name,
            ok: true,
            result: {
              found: true,
              chunks: data.map((d) => d.content),
            },
          };
        }
      }
      return {
        name,
        ok: true,
        result: {
          found: false,
          query: args.query,
          message:
            "No company documents or product catalogue have been uploaded to the Knowledge Base yet.",
        },
      };
    }

    if (name === "get_recent_conversations") {
      const args = recentConvSchema.parse(rawArgs || {});
      const items = (ws.briefings[0]?.items || []).slice(0, args.limit || 10);
      return {
        name,
        ok: true,
        result: {
          count: items.length,
          conversations: items,
        },
      };
    }

    if (name === "list_whatsapp_templates") {
      const args = z
        .object({ syncFromMeta: z.boolean().optional() })
        .parse(rawArgs || {});
      if (args.syncFromMeta) {
        const synced = await fetchAndSyncApprovedTemplates(userId);
        return { name, ok: synced.ok, result: synced };
      }
      const templates = ws.whatsappTemplates || [];
      return {
        name,
        ok: true,
        result: { count: templates.length, templates },
      };
    }

    if (name === "send_whatsapp_message") {
      const args = sendWhatsAppSchema.parse(rawArgs || {});
      const res = await send_whatsapp_message({
        userId,
        phoneNumber: args.phoneNumber,
        message: args.message,
        customerId: args.customerId,
        templateName: args.templateName,
        approved: false, // Always require owner confirmation first
      });
      return {
        name,
        ok: res.ok || Boolean(res.approvalRequired),
        result: res,
      };
    }

    return {
      name,
      ok: false,
      result: { error: `Tool "${name}" is not allowlisted.` },
    };
  } catch (err) {
    return {
      name,
      ok: false,
      result: {
        error: err instanceof Error ? err.message : "Tool execution failed",
      },
    };
  }
}
