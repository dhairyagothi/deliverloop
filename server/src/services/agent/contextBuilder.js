import defaultPrisma from "../../config/database.js";
import { getWorkflow } from "../conversation/reasonWorkflow.js";
import { formatIstDateOffset } from "../../utils/dateParser.js";

/**
 * Builds a minimized, PII-free context object for the agent.
 * Never includes phone numbers, raw street addresses, or TMS API keys.
 */
export async function buildConversationContext(conversationId, prisma = defaultPrisma) {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: {
      shipment: true,
      messages: {
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      outcomes: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  if (!conversation) {
    throw new Error(`Conversation not found: ${conversationId}`);
  }

  const shipment = conversation.shipment;
  const workflow = getWorkflow(shipment.latestNdrReason);
  const latestOutcome = conversation.outcomes[0] ?? null;

  return {
    conversationId: conversation.id,
    conversationState: conversation.status,
    ndrReason: shipment.latestNdrReason,
    shipmentStatus: shipment.shipmentStatus,
    paymentMode: shipment.paymentMode,
    workflowObjective: workflow.objective,
    requiredFields: workflow.requiredFields,
    language: conversation.language,
    currentDate: formatIstDateOffset(0).date,
    pendingIntent: latestOutcome?.status === "AWAITING_CONFIRMATION" || latestOutcome?.status === "COLLECTING"
      ? latestOutcome.intent
      : null,
    pendingData: latestOutcome?.structuredData ?? {},
    recentMessages: conversation.messages
      .slice()
      .reverse()
      .map((m) => ({ sender: m.sender, text: m.text })),
  };
}
