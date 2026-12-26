import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getWorkspace } from "@/lib/store";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ws = getWorkspace(user.id);
  const customers = ws.customers || [];
  const messages = ws.whatsappMessages || [];
  const conversations = ws.whatsappConversations || [];
  const campaigns = ws.campaigns || [];
  const tasks = ws.tasks || [];

  const totalCustomers = customers.length;
  const newCustomers = customers.filter((c) => c.leadStatus === "New").length;
  const interestedLeads = customers.filter((c) => c.leadStatus === "Interested").length;
  const convertedLeads = customers.filter((c) => c.leadStatus === "Converted").length;

  const incomingMessages = messages.filter((m) => m.direction === "inbound").length;
  const outgoingMessages = messages.filter((m) => m.direction === "outbound").length;
  const deliveryFailures = messages.filter((m) => m.status === "failed").length;

  const aiHandled = conversations.filter((c) => c.aiEnabled && !c.humanHandoff).length;
  const humanHandled = conversations.filter((c) => c.humanHandoff).length;

  const campaignSent = campaigns.reduce(
    (acc, c) => acc + c.recipients.filter((r) => r.status === "sent").length,
    0
  );
  const campaignFailed = campaigns.reduce(
    (acc, c) => acc + c.recipients.filter((r) => r.status === "failed").length,
    0
  );

  return NextResponse.json({
    metrics: {
      totalCustomers,
      newCustomers,
      totalConversations: conversations.length,
      incomingMessages,
      outgoingMessages,
      aiHandled,
      humanHandled,
      interestedLeads,
      convertedLeads,
      conversionRate:
        totalCustomers > 0
          ? Number(((convertedLeads / totalCustomers) * 100).toFixed(1))
          : 0,
      totalCampaigns: campaigns.length,
      campaignSent,
      campaignFailed,
      deliveryFailures,
      pendingTasks: tasks.filter((t) => t.status === "Pending").length,
      completedTasks: tasks.filter((t) => t.status === "Completed").length,
    },
    auditLogs: (ws.auditLogs || []).slice(0, 20),
  });
}
