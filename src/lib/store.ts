import fs from "fs";
import path from "path";
import crypto from "crypto";
import { env } from "./env";
import { hashPassword } from "./crypto";
import {
  AlertItem,
  AgentInstructionsConfig,
  AgentMemoryRecord,
  AuditLogRecord,
  AutomationRuleRecord,
  BriefingRecord,
  CampaignRecord,
  ChatMessage,
  CustomerRecord,
  CustomBriefingSchedule,
  IntegrationId,
  IntegrationItem,
  KnowledgeDocumentRecord,
  ProductRecord,
  SuggestedAlert,
  TaskRecord,
  UserProfile,
  WhatsAppConversationRecord,
  WhatsAppMessageRecord,
  WhatsAppProcessingLogRecord,
  WhatsAppTemplateRecord,
} from "./types";
import type { WhatsAppApprovalItem } from "./whatsapp";

interface StoredUser extends UserProfile {
  passwordHash: string;
}

interface UserWorkspace {
  integrations: IntegrationItem[];
  briefings: BriefingRecord[];
  customBriefings: CustomBriefingSchedule[];
  alerts: AlertItem[];
  suggestedAlerts: SuggestedAlert[];
  chatHistory: ChatMessage[];
  customers?: CustomerRecord[];
  tasks?: TaskRecord[];
  auditLogs?: AuditLogRecord[];
  whatsappApprovals?: WhatsAppApprovalItem[];
  whatsappMessages?: WhatsAppMessageRecord[];
  whatsappConversations?: WhatsAppConversationRecord[];
  knowledgeDocuments?: KnowledgeDocumentRecord[];
  agentInstructions?: AgentInstructionsConfig;
  agentMemory?: AgentMemoryRecord[];
  campaigns?: CampaignRecord[];
  automations?: AutomationRuleRecord[];
  products?: ProductRecord[];
  whatsappTemplates?: WhatsAppTemplateRecord[];
  processedWebhookIds?: string[];
  whatsappGlobalAutoReply?: boolean;
  whatsappProcessingLogs?: WhatsAppProcessingLogRecord[];
}

interface DatabaseSchema {
  users: StoredUser[];
  workspaces: Record<string, UserWorkspace>;
}

const DATA_DIR = path.join(process.cwd(), ".data");
const STORE_PATH = path.join(DATA_DIR, "store.json");

function createDefaultIntegrations(allDisconnected = false): IntegrationItem[] {
  const isConn = !allDisconnected;
  return [
    {
      id: "gmail",
      name: "Gmail",
      description:
        "Connect to your inbox, fetch messages, search emails, and compose replies via MCP.",
      connected: isConn,
      status: isConn ? "Connected" : "Disconnected",
      lastSyncedAt: isConn ? new Date().toISOString() : null,
      tools: [
        {
          name: "gmail_list_messages",
          description: "List messages in the user's mailbox",
          arguments: "arguments: { q?: string, maxResults?: number }",
        },
        {
          name: "gmail_get_message",
          description: "Retrieve a specific message by ID",
          arguments: "arguments: { id: string }",
        },
        {
          name: "gmail_search_messages",
          description: "Search inbox with query string",
          arguments: "arguments: { q: string }",
        },
        {
          name: "gmail_send_reply",
          description: "Send an email reply to an existing thread",
          arguments: "arguments: { to: string, subject: string, body: string }",
        },
      ],
    },
    {
      id: "whatsapp",
      name: "WhatsApp",
      description:
        "Sync conversations, fetch message logs, and send automated client messages.",
      connected: isConn,
      status: isConn ? "Connected" : "Disconnected",
      lastSyncedAt: isConn ? new Date().toISOString() : null,
      tools: [
        {
          name: "whatsapp_get_recent_messages",
          description: "Fetch recent messages across all active chat conversations",
          arguments: "arguments: { limit?: number }",
        },
        {
          name: "whatsapp_get_chat_history",
          description: "Read chat history for a specific contact or chat JID",
          arguments: "arguments: { chatId: string, limit?: number }",
        },
        {
          name: "whatsapp_send_message",
          description: "Send a text message to a contact JID or phone number",
          arguments: "arguments: { to: string, body: string }",
        },
        {
          name: "whatsapp_search_chats",
          description: "Search chats matching a text query",
          arguments: "arguments: { query: string }",
        },
      ],
    },
    {
      id: "slack",
      name: "Slack",
      description:
        "Post updates to channels, sync workspace history, and notify team members.",
      connected: false,
      status: "Disconnected",
      lastSyncedAt: null,
      tools: [
        {
          name: "slack_list_channels",
          description: "List public and private channels in workspace",
          arguments: "arguments: { types?: string }",
        },
        {
          name: "slack_post_message",
          description: "Post a message to a Slack channel",
          arguments: "arguments: { channel: string, text: string }",
        },
      ],
    },
    {
      id: "outlook",
      name: "Outlook Calendar",
      description:
        "Analyze calendar appointments, list inbox, and manage event schedules.",
      connected: false,
      status: "Disconnected",
      lastSyncedAt: null,
      tools: [
        {
          name: "outlook_list_events",
          description: "List upcoming calendar events and conflicts",
          arguments: "arguments: { startDateTime: string, endDateTime: string }",
        },
        {
          name: "outlook_create_event",
          description: "Schedule a new calendar meeting",
          arguments: "arguments: { subject: string, start: string, end: string }",
        },
      ],
    },
    {
      id: "discord",
      name: "Discord",
      description:
        "Monitor channel chats, post announcements, and index community servers.",
      connected: false,
      status: "Disconnected",
      lastSyncedAt: null,
      tools: [
        {
          name: "discord_read_messages",
          description: "Read recent messages from a Discord channel",
          arguments: "arguments: { channelId: string, limit?: number }",
        },
      ],
    },
    {
      id: "linkedin",
      name: "LinkedIn",
      description:
        "Extract feed updates, post news shares, and manage member profiles.",
      connected: false,
      status: "Disconnected",
      lastSyncedAt: null,
      tools: [
        {
          name: "linkedin_get_messages",
          description: "Fetch recent InMail and connection messages",
          arguments: "arguments: { count?: number }",
        },
      ],
    },
    {
      id: "telegram",
      name: "Telegram",
      description:
        "Monitor Telegram bot channels, group chats, and urgent direct messages.",
      connected: false,
      status: "Disconnected",
      lastSyncedAt: null,
      tools: [
        {
          name: "telegram_get_updates",
          description: "Fetch latest incoming messages from connected chats",
          arguments: "arguments: { offset?: number, limit?: number }",
        },
      ],
    },
  ];
}

function createDefaultWorkspace(): UserWorkspace {
  const todayStr = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });

  const latestBriefing: BriefingRecord = {
    id: "brief-1",
    title: `Domain Renewal, Appointment Request & Security Alerts — ${todayStr}`,
    dateLabel: `${todayStr}, 09:08 AM`,
    summary:
      "Today's briefing highlights an urgent task to renew your 'aicareerguru.xyz' domain, which is expiring soon, along with a request from Alex Mercer to schedule a new appointment and review the contractor NDA. A new device sign-in security alert was also detected and requires verification.",
    counts: {
      Email: 15,
      Messages: 20,
      Mentions: 1,
      Tasks: 3,
      "Follow-Ups": 1,
    },
    items: [
      {
        id: "item-1",
        source: "gmail",
        category: "Email",
        title: "Re: Request to Schedule Appointment and Product Update",
        sender: "Alex Mercer",
        senderEmail: "alex.mercer@acmecorp.io",
        snippet:
          "Let's schedule our next sync on Monday at 11:30 AM. I'd be happy to walk through the Q3 roadmap and contractor onboarding.",
        timestamp: "03:53 PM",
        priority: "Medium",
      },
      {
        id: "item-2",
        source: "gmail",
        category: "Email",
        title: "Security Briefing: Weekly Threat Summary",
        sender: "Arcjet Reports",
        senderEmail: "reports@arcjet.com",
        snippet:
          "0 threats blocked for UmiyaVoice Workspace this week. All API endpoints operating normally with AES-256 encryption.",
        timestamp: "01:49 PM",
        priority: "Low",
      },
      {
        id: "item-3",
        source: "gmail",
        category: "Email",
        title: "Last chance to keep your domain: aicareerguru.xyz",
        sender: "Hostinger",
        senderEmail: "team@user.hostinger.com",
        snippet:
          "Your domain 'aicareerguru.xyz' is about to expire. Renew now to avoid service interruption.",
        timestamp: "11:22 AM",
        priority: "High",
      },
      {
        id: "item-4",
        source: "whatsapp",
        category: "Messages",
        title: "Pitch Slides before 5 PM call",
        sender: "John Carter",
        snippet:
          "Hey, send me the updated pitch slides before our 5 PM investor call!",
        timestamp: "2m ago",
        priority: "High",
      },
      {
        id: "item-5",
        source: "gmail",
        category: "Mentions",
        title: "Mentioned in Contractor NDA Thread",
        sender: "Legal Ops",
        senderEmail: "legal@acmecorp.io",
        snippet:
          "@You: We need to review and sign the NDA before onboarding the contractors this Friday.",
        timestamp: "14m ago",
        priority: "High",
      },
      {
        id: "item-6",
        source: "gmail",
        category: "Tasks",
        title: "Renew aicareerguru.xyz domain",
        sender: "Hostinger",
        snippet:
          "Your domain 'aicareerguru.xyz' has expired. Complete renewal in registrar dashboard.",
        timestamp: "11:14 AM",
        priority: "High",
        completed: false,
      },
      {
        id: "item-7",
        source: "whatsapp",
        category: "Tasks",
        title: "Send Pitch Slides to John",
        sender: "John Carter",
        snippet: "Reminder set for Today, 4:45 PM before the 5 PM call.",
        timestamp: "Today",
        priority: "Medium",
        completed: false,
      },
      {
        id: "item-8",
        source: "gmail",
        category: "Tasks",
        title: "Schedule appointment with Alex Mercer",
        sender: "Alex Mercer",
        snippet: "Confirm Monday 11:30 AM calendar slot and send invite.",
        timestamp: "03:53 PM",
        priority: "Medium",
        completed: false,
      },
      {
        id: "item-9",
        source: "gmail",
        category: "Follow-Ups",
        title: "Follow up on Alex Mercer's appointment request",
        sender: "Alex Mercer",
        senderEmail: "alex.mercer@acmecorp.io",
        snippet: "Awaiting confirmation of your available time slots.",
        timestamp: "02:26 AM",
        priority: "Medium",
      },
    ],
  };

  return {
    integrations: createDefaultIntegrations(),
    briefings: [
      latestBriefing,
      {
        ...latestBriefing,
        id: "brief-2",
        title: "Domain Renewal & Appointment Request — Yesterday",
        dateLabel: "Yesterday, 09:00 AM",
      },
    ],
    customBriefings: [
      {
        id: "cb-1",
        title: "Morning Updates",
        description: "Summarize urgent work emails and WhatsApp messages every morning.",
        apps: ["gmail", "whatsapp"],
        categories: ["Email", "Messages", "Tasks"],
        scheduledTime: "09:00",
        frequency: "Daily",
        priority: "High",
      },
    ],
    alerts: [
      {
        id: "alert-1",
        title: "New device signed in to AI Recruiter Voice Agent account",
        description:
          'The email states: "A new device just signed in to your AI Recruiter Voice Agent account. If you don\'t recognize this device, please secure your account."',
        source: "gmail",
        priority: "High",
        status: "Triggered",
        createdAt: "about 6 hours ago",
        triggerRule:
          "Notification of a new device sign-in to an account, with a security verification prompt.",
        aiSummary:
          "Unrecognized device login detected on AI Recruiter Voice Agent. Immediate verification recommended.",
        aiSuggestedAction:
          "Verify the new device sign-in; if unrecognized, secure your AI Recruiter Voice Agent account immediately.",
      },
      {
        id: "alert-2",
        title: "Domain(s) expiring soon",
        description:
          "A notification indicates that you have domain(s) expiring soon (aicareerguru.xyz) and need to renew them to retain ownership.",
        source: "gmail",
        priority: "High",
        status: "Triggered",
        createdAt: "about 6 hours ago",
        triggerRule:
          "Alert when registrar sends domain expiration or last-chance renewal notices.",
      },
      {
        id: "alert-3",
        title: "Request to Schedule Appointment",
        description:
          "A request has been made to schedule an appointment to discuss Q3 roadmap status and contractor onboarding.",
        source: "gmail",
        priority: "Medium",
        status: "Triggered",
        createdAt: "about 6 hours ago",
        triggerRule:
          "Detect incoming meeting or appointment scheduling requests across connected apps.",
      },
      {
        id: "alert-4",
        title: "Weekly Arcjet Security Report Processed",
        description: "0 threats blocked across workspace APIs in the last 7 days.",
        source: "gmail",
        priority: "Low",
        status: "Resolved",
        createdAt: "1 day ago",
        triggerRule: "Weekly security digest ingestion.",
      },
    ],
    suggestedAlerts: [
      {
        id: "sug-1",
        title: "Domain Expiry Alert",
        description:
          "Receive an immediate alert for critical domain renewal notices to prevent loss of your domain, based on activity like 'Last chance to keep your domain'.",
        priority: "High",
        apps: ["gmail"],
        triggerRule:
          "Alert me when Gmail receives a domain expiry or renewal warning.",
      },
      {
        id: "sug-2",
        title: "New Appointment Request",
        description:
          "Get alerted for new requests to schedule or reschedule appointments, ensuring important meetings aren't missed.",
        priority: "High",
        apps: ["gmail", "whatsapp"],
        triggerRule:
          "Alert me when a contact requests to schedule a call or meeting.",
      },
      {
        id: "sug-3",
        title: "Important Event Date Inquiry",
        description:
          "Monitor WhatsApp and Gmail for urgent deadline or deliverable reminders.",
        priority: "Medium",
        apps: ["whatsapp", "gmail"],
        triggerRule:
          "Alert me when messages mention urgent, deadline, NDA, or invoice.",
      },
    ],
    chatHistory: [
      {
        id: "msg-welcome",
        role: "assistant",
        content:
          "Hello! I am your UmiyaVoice.ai cognitive personal assistant. I monitor your connected **Gmail** and **WhatsApp** in real-time. Ask me to draft email replies, fetch summaries, or list your action items.",
        refs: ["gmail", "whatsapp"],
        suggestions: [
          "Summarize my emails from today",
          "Which domain is expiring?",
          "Draft a reply to Alex Mercer",
        ],
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      },
    ],
    customers: [
      {
        id: "cust-demo-1",
        name: "Rohan Sharma",
        phone: "+919876543210",
        email: "rohan.sharma@example.com",
        location: "Ahmedabad",
        tags: ["1.5 Ton Split AC", "Annual Maintenance"],
        productInterests: ["AC Servicing", "Gas Refill"],
        serviceRequirements: "1.5 ton inverter AC seasonal servicing",
        leadStatus: "Interested",
        marketingConsent: true,
        consentSource: "WhatsApp Opt-in",
        consentTimestamp: new Date().toISOString(),
        preferredLanguage: "Hinglish",
        assignedTo: "Human Rep - Rahul",
        notes: "Requested weekend slot",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: "cust-demo-2",
        name: "Priya Mehta",
        phone: "+919825011223",
        email: "priya.mehta@example.com",
        location: "Surat",
        tags: ["Commercial HVAC"],
        productInterests: ["2 Ton Cassette AC"],
        serviceRequirements: "New office installation quote",
        leadStatus: "Follow-up Required",
        marketingConsent: false,
        preferredLanguage: "English",
        notes: "Imported lead - consent not yet confirmed",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
    tasks: [
      {
        id: "task-demo-1",
        customerId: "cust-demo-1",
        customerName: "Rohan Sharma",
        title: "Confirm Saturday AC servicing slot",
        description: "Follow up on 1.5 ton inverter AC service booking",
        status: "Pending",
        priority: "High",
        assignedTo: "Rahul",
        createdBy: "AI Employee",
        createdAt: new Date().toISOString(),
      },
    ],
    auditLogs: [],
  };
}

let memoryStore: DatabaseSchema | null = null;
let seededDemo = false;

function readStore(): DatabaseSchema {
  if (memoryStore) return memoryStore;
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, "utf8");
      memoryStore = JSON.parse(raw) as DatabaseSchema;
      return memoryStore;
    }
  } catch {
    // Fall back to fresh store
  }
  memoryStore = { users: [], workspaces: {} };
  return memoryStore;
}

function writeStore(data: DatabaseSchema) {
  memoryStore = data;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), "utf8");
  } catch {
    // In read-only serverless environments, keep in memory
  }
}

function createCleanMainWorkspace(ownerName: string): UserWorkspace {
  return {
    integrations: createDefaultIntegrations(true),
    briefings: [
      {
        id: "brief-clean-1",
        title: "Workspace Ready — No Briefings Yet",
        dateLabel: "Just now",
        summary:
          "Your personal UmiyaVoice.ai workspace is clean. Connect your channels in Integrations or add your GEMINI_API_KEY in .env to generate live briefings. You can also switch to the Demo Account anytime from the sidebar.",
        counts: {
          Email: 0,
          Messages: 0,
          Mentions: 0,
          Tasks: 0,
          "Follow-Ups": 0,
        },
        items: [],
      },
    ],
    customBriefings: [],
    alerts: [],
    suggestedAlerts: [],
    chatHistory: [
      {
        id: "msg-welcome",
        role: "assistant",
        content: `Hello **${ownerName}**! Welcome to your clean **UmiyaVoice.ai** workspace. Connect your channels in **Integrations** or add your \`GEMINI_API_KEY\` in \`.env\` to start automating briefings, alerts, and replies.`,
        refs: [],
        suggestions: [
          "How do I connect Gmail?",
          "What can UmiyaVoice.ai do?",
        ],
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      },
    ],
    customers: [],
    tasks: [],
    auditLogs: [],
  };
}

export function appendAuditLog(
  userId: string,
  entry: Omit<AuditLogRecord, "id" | "createdAt">
) {
  const ws = getWorkspace(userId);
  if (!ws.auditLogs) ws.auditLogs = [];
  ws.auditLogs.unshift({
    ...entry,
    id: "audit-" + crypto.randomUUID().slice(0, 8),
    createdAt: new Date().toISOString(),
  });
  if (ws.auditLogs.length > 200) {
    ws.auditLogs = ws.auditLogs.slice(0, 200);
  }
  saveWorkspace(userId, ws);
}

export async function ensureDemoUser(): Promise<void> {
  if (seededDemo) return;
  seededDemo = true;
  const store = readStore();
  let changed = false;

  // 1. Seed Clean Main Account (Arvind Patel)
  const mainId = "user-main-1";
  const existingMain = store.users.find((u) => u.id === mainId);
  if (!existingMain) {
    const passwordHash = await hashPassword("MainPass123!");
    store.users.push({
      id: mainId,
      name: env.mainAccountName,
      email: env.mainAccountEmail.toLowerCase(),
      plan: "Pro",
      createdAt: new Date().toISOString(),
      passwordHash,
    });
    store.workspaces[mainId] = createCleanMainWorkspace(env.mainAccountName);
    changed = true;
  }

  // 2. Seed Demo Account (sample data only shown when switched to Demo)
  const demoId = "user-demo-1";
  const demoEmail = "demo@umiyavoice.ai";
  if (!store.users.some((u) => u.id === demoId)) {
    const passwordHash = await hashPassword("DemoPass123!");
    store.users.push({
      id: demoId,
      name: "Alex Morgan (Demo)",
      email: demoEmail,
      plan: "Pro",
      createdAt: new Date().toISOString(),
      passwordHash,
    });
    store.workspaces[demoId] = createDefaultWorkspace();
    changed = true;
  }

  if (changed) {
    writeStore(store);
  }
}

export async function getMainUser(): Promise<UserProfile> {
  await ensureDemoUser();
  return getUserById("user-main-1")!;
}

export async function getDemoUser(): Promise<UserProfile> {
  await ensureDemoUser();
  return getUserById("user-demo-1")!;
}

export async function createUser(
  name: string,
  email: string,
  password: string
): Promise<UserProfile> {
  await ensureDemoUser();
  const store = readStore();
  const normalized = email.trim().toLowerCase();
  if (store.users.some((u) => u.email === normalized)) {
    throw new Error("An account with this email already exists.");
  }
  const id = "user-" + crypto.randomUUID();
  const passwordHash = await hashPassword(password);
  const user: StoredUser = {
    id,
    name: name.trim(),
    email: normalized,
    plan: "Starter",
    createdAt: new Date().toISOString(),
    passwordHash,
  };
  store.users.push(user);
  store.workspaces[id] = createDefaultWorkspace();
  writeStore(store);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    plan: user.plan,
    createdAt: user.createdAt,
  };
}

export function findUserByEmail(email: string): StoredUser | null {
  const store = readStore();
  return store.users.find((u) => u.email === email.trim().toLowerCase()) || null;
}

export function getUserById(userId: string): UserProfile | null {
  const store = readStore();
  const u = store.users.find((x) => x.id === userId);
  if (!u) return null;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    plan: u.plan,
    createdAt: u.createdAt,
  };
}

export function updateUserProfile(
  userId: string,
  updates: Partial<Pick<UserProfile, "name" | "plan">>
): UserProfile | null {
  const store = readStore();
  const u = store.users.find((x) => x.id === userId);
  if (!u) return null;
  if (updates.name) u.name = updates.name.trim().slice(0, 80);
  if (updates.plan) u.plan = updates.plan;
  writeStore(store);
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    plan: u.plan,
    createdAt: u.createdAt,
  };
}

export function getWorkspace(userId: string): UserWorkspace {
  const store = readStore();
  if (!store.workspaces[userId]) {
    store.workspaces[userId] = createDefaultWorkspace();
    writeStore(store);
  }
  return store.workspaces[userId];
}

export function saveWorkspace(userId: string, workspace: UserWorkspace) {
  const store = readStore();
  store.workspaces[userId] = workspace;
  writeStore(store);
}

export function toggleIntegration(
  userId: string,
  integrationId: IntegrationId
): IntegrationItem[] {
  const ws = getWorkspace(userId);
  ws.integrations = ws.integrations.map((item) => {
    if (item.id !== integrationId) return item;
    const connected = !item.connected;
    return {
      ...item,
      connected,
      status: connected ? "Connected" : "Disconnected",
      lastSyncedAt: connected ? new Date().toISOString() : item.lastSyncedAt,
    };
  });
  saveWorkspace(userId, ws);
  return ws.integrations;
}
