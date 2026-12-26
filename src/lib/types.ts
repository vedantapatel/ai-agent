export type IntegrationId =
  | "gmail"
  | "whatsapp"
  | "slack"
  | "outlook"
  | "discord"
  | "linkedin"
  | "telegram";

export interface McpToolSchema {
  name: string;
  description: string;
  arguments: string;
}

export interface IntegrationItem {
  id: IntegrationId;
  name: string;
  description: string;
  connected: boolean;
  status: "Connected" | "Disconnected";
  lastSyncedAt: string | null;
  tools: McpToolSchema[];
}

export type BriefingCategory =
  | "Email"
  | "Messages"
  | "Mentions"
  | "Tasks"
  | "Follow-Ups";

export type PriorityLevel = "High" | "Medium" | "Low";

export interface FeedItem {
  id: string;
  source: IntegrationId;
  category: BriefingCategory;
  title: string;
  sender: string;
  senderEmail?: string;
  snippet: string;
  timestamp: string;
  priority: PriorityLevel;
  completed?: boolean;
}

export interface BriefingRecord {
  id: string;
  title: string;
  dateLabel: string;
  summary: string;
  counts: Record<BriefingCategory, number>;
  items: FeedItem[];
}

export interface CustomBriefingSchedule {
  id: string;
  title: string;
  description: string;
  apps: IntegrationId[];
  categories: BriefingCategory[];
  scheduledTime: string;
  frequency: "Daily" | "Weekly" | "Hourly";
  priority: PriorityLevel;
}

export type AlertStatus = "Triggered" | "Resolved" | "Snoozed";

export interface AlertItem {
  id: string;
  title: string;
  description: string;
  source: IntegrationId;
  priority: PriorityLevel;
  status: AlertStatus;
  createdAt: string;
  triggerRule: string;
  aiSummary?: string;
  aiSuggestedAction?: string;
}

export interface SuggestedAlert {
  id: string;
  title: string;
  description: string;
  priority: PriorityLevel;
  apps: IntegrationId[];
  triggerRule: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  refs?: IntegrationId[];
  suggestions?: string[];
  executedTools?: Array<{ name: string; ok: boolean }>;
  pendingApproval?: {
    id: string;
    phoneNumber: string;
    customerName?: string;
    messageBody: string;
    templateName?: string;
    requiresTemplate: boolean;
    within24hWindow: boolean;
    marketingConsent: boolean;
    status: "pending" | "approved" | "rejected" | "sent" | "failed";
    metaMessageId?: string;
    errorMessage?: string;
  };
  requestId?: string;
  timestamp: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  plan: "Starter" | "Pro" | "Enterprise";
  createdAt: string;
}

export type LeadStatus =
  | "New"
  | "Contacted"
  | "Interested"
  | "Not Interested"
  | "Follow-up Required"
  | "Converted"
  | "Lost"
  | "Opted Out";

export interface CustomerRecord {
  id: string;
  name: string;
  phone: string;
  email?: string;
  location?: string;
  tags: string[];
  productInterests: string[];
  serviceRequirements?: string;
  leadStatus: LeadStatus;
  marketingConsent: boolean;
  consentSource?: string;
  consentTimestamp?: string;
  preferredLanguage: string;
  assignedTo?: string;
  notes?: string;
  lastConversationAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TaskRecord {
  id: string;
  customerId?: string;
  customerName?: string;
  title: string;
  description?: string;
  status: "Pending" | "In Progress" | "Completed" | "Cancelled";
  priority: PriorityLevel;
  dueAt?: string;
  assignedTo?: string;
  createdBy: string;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorId: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface WhatsAppMessageRecord {
  id: string;
  phoneNumber: string;
  customerId?: string;
  customerName?: string;
  direction: "inbound" | "outbound";
  messageType: "text" | "template" | "media";
  body: string;
  templateName?: string;
  metaMessageId?: string;
  status: string;
  createdAt: string;
}

export interface WhatsAppConversationRecord {
  phoneNumber: string;
  customerId?: string;
  customerName: string;
  aiEnabled: boolean;
  humanHandoff: boolean;
  lastMessageAt: string;
  lastMessagePreview: string;
}

export type WhatsAppAiStage =
  | "message_received"
  | "customer_identified"
  | "gemini_processing"
  | "ai_response_generated"
  | "whatsapp_sending"
  | "reply_sent"
  | "processing_failed"
  | "skipped";

export interface WhatsAppProcessingLogRecord {
  id: string;
  metaMessageId: string;
  phoneNumber: string;
  stage: WhatsAppAiStage;
  detail: string;
  createdAt: string;
}

export interface KnowledgeDocumentRecord {
  id: string;
  title: string;
  category: string;
  fileName: string;
  fileType: string;
  status: "processing" | "ready" | "failed";
  errorMessage?: string;
  chunks: Array<{ id: string; content: string; embedding?: number[] }>;
  createdAt: string;
}

export interface AgentInstructionsConfig {
  employeeName: string;
  businessName: string;
  employeeRole: string;
  tone: string;
  workingHours: string;
  systemInstructions: string;
  versions: Array<{
    version: number;
    systemInstructions: string;
    createdAt: string;
  }>;
}

export interface AgentMemoryRecord {
  id: string;
  category: "business" | "customer" | "conversation" | "agent";
  title: string;
  content: string;
  source: string;
  customerId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WhatsAppTemplateComponent {
  type: string;
  text?: string;
  format?: string;
}

export interface WhatsAppTemplateRecord {
  id: string;
  metaTemplateId: string;
  name: string;
  category: string;
  language: string;
  status: string;
  bodyText: string;
  variableCount: number;
  components: WhatsAppTemplateComponent[];
  syncedAt: string;
}

export interface CampaignRecord {
  id: string;
  name: string;
  instruction: string;
  templateName: string;
  templateLanguage: string;
  templateCategory: string;
  templateBody: string;
  messagePreview: string;
  status:
    | "Draft"
    | "Awaiting Approval"
    | "Scheduled"
    | "Running"
    | "Paused"
    | "Completed"
    | "Failed"
    | "Cancelled";
  recipients: Array<{
    customerId: string;
    name: string;
    phone: string;
    variables: string[];
    renderedPreview: string;
    status: "pending" | "sent" | "failed";
    metaMessageId?: string;
    errorMessage?: string;
  }>;
  scheduledAt?: string;
  createdAt: string;
}

export interface AutomationRuleRecord {
  id: string;
  name: string;
  naturalInstruction?: string;
  triggerType:
    | "incoming_whatsapp"
    | "new_customer"
    | "new_lead"
    | "customer_reply"
    | "followup_due"
    | "scheduled_time";
  conditions: Record<string, string>;
  actions: Array<{ type: string; params: Record<string, string> }>;
  enabled: boolean;
  version: number;
  executions: Array<{
    id: string;
    status: "success" | "failed";
    errorMessage?: string;
    executedAt: string;
  }>;
  createdAt: string;
}

export interface ProductRecord {
  id: string;
  name: string;
  model: string;
  capacity: string;
  description: string;
  sellingPrice: number;
  serviceCharges: number;
  installationCharges: number;
  discountRules: string;
  available: boolean;
  updatedAt: string;
}
