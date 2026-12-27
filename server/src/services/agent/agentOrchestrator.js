import defaultPrisma from "../../config/database.js";
import { buildConversationContext } from "./contextBuilder.js";
import { extractOutcome } from "./outcomeExtractor.js";
import {
  buildCustomerResponse,
  formatVerifiedActionReply,
  TEMPLATES,
} from "./responseGenerator.js";
import { CONVERSATION_STATES, isTerminalState } from "../conversation/conversationState.js";
import { processOptOut } from "../security/optOutService.js";
import { detectLanguage } from "./languageDetector.js";
import { appendTimelineEvent } from "../timeline/timelineService.js";
import { executeAction } from "../actions/actionExecutor.js";
import { createTmsClient } from "../tms/shipmentService.js";
import { decryptSecret } from "../../utils/crypto.js";
import { isActionAllowed } from "../security/actionPolicy.js";
import { normalizeReasonCode } from "../conversation/reasonWorkflow.js";

function buildActionFromOutcome(intent, structuredData, shipment) {
  switch (intent) {
    case "RESCHEDULE_DELIVERY":
      if (!structuredData.preferredDate || !structuredData.preferredSlot) return null;
      return {
        type: "RESCHEDULE_DELIVERY",
        payload: {
          date: structuredData.preferredDate,
          slot: structuredData.preferredSlot,
          note: `Customer requested ${structuredData.preferredSlot} delivery.`,
        },
      };
    case "ADDRESS_UPDATE":
      if (!structuredData.line1 || !structuredData.landmark || !structuredData.pincode) return null;
      return {
        type: "ADDRESS_UPDATE",
        payload: {
          line1: structuredData.line1,
          landmark: structuredData.landmark,
          city: structuredData.city || shipment?.city || "India",
          pincode: structuredData.pincode,
        },
      };
    case "SWITCH_TO_PREPAID":
      return {
        type: "SWITCH_TO_PREPAID",
        payload: { mode: "prepaid" },
      };
    case "CUSTOMER_REFUSAL":
    case "NOT_ORDERED":
      return {
        type: "CUSTOMER_REFUSAL",
        payload: {
          reason:
            intent === "NOT_ORDERED"
              ? "Customer confirmed they did not order this shipment."
              : "Customer confirmed refusal of delivery.",
        },
      };
    default:
      return null;
  }
}

/**
 * Central orchestrator for incoming customer messages.
 * Used identically by:
 *   - POST /api/eval/conversations/:id/messages
 *   - POST /api/conversations/:id/messages
 */
export async function processCustomerMessage(
  conversationId,
  text,
  {
    prisma = defaultPrisma,
    now = new Date(),
    tmsClientOverride = null,
    externalMessageId = null,
    structuredAddress = null,
  } = {}
) {
  if (externalMessageId) {
    const duplicate = await prisma.message.findUnique({
      where: { externalMessageId: String(externalMessageId) },
      select: { id: true },
    });
    if (duplicate) {
      return { messages: [], deduplicated: true };
    }
  }
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: { shipment: true },
  });

  if (!conversation) {
    const err = new Error(`Conversation not found: ${conversationId}`);
    err.status = 404;
    throw err;
  }

  if (isTerminalState(conversation.status)) {
    return { messages: [], status: conversation.status };
  }

  if (conversation.controlMode === "HUMAN") {
    await prisma.message.create({
      data: {
        conversationId,
        sender: "CUSTOMER",
        text,
        detectedLanguage: detectLanguage(text, conversation.language),
      },
    });
    return { messages: [], status: conversation.status, controlMode: "HUMAN" };
  }

  // STOP opt-out runs deterministically before any LLM call.
  if (await processOptOut(conversation, text, prisma, externalMessageId)) {
    const lang = detectLanguage(text, conversation.language || "ENGLISH");
    const replyText = TEMPLATES.OPT_OUT[lang] || TEMPLATES.OPT_OUT.ENGLISH;

    await appendTimelineEvent({
      shipmentId: conversation.shipmentId,
      eventType: "CUSTOMER_OPTED_OUT",
      metadata: { conversationId },
      prisma,
    });

    // Attempt TMS opt-out sync immediately if a TMS client / key is available.
    const tmsClient =
      tmsClientOverride ??
      (conversation.encryptedTmsKey
        ? createTmsClient({ apiKey: decryptSecret(conversation.encryptedTmsKey) })
        : null);

    if (tmsClient) {
      await executeAction({
        tmsClient,
        shipmentId: conversation.shipmentId,
        awb: conversation.shipment.awb,
        conversationId,
        outcomeId: `optout_${conversationId}`,
        action: { type: "OPT_OUT", payload: {} },
        prisma,
      });
    }

    await prisma.message.create({
      data: {
        conversationId,
        sender: "AGENT",
        text: replyText,
        detectedLanguage: lang,
      },
    });

    return {
      messages: [{ text: replyText }],
      status: CONVERSATION_STATES.OPTED_OUT,
    };
  }

  // Persist customer message.
  const incomingLang = detectLanguage(text, conversation.language || "ENGLISH");
  await prisma.message.create({
    data: {
      conversationId,
      sender: "CUSTOMER",
      externalMessageId: externalMessageId ? String(externalMessageId) : null,
      text,
      detectedLanguage: incomingLang,
    },
  });

  await appendTimelineEvent({
    shipmentId: conversation.shipmentId,
    eventType: "CUSTOMER_MESSAGE_RECEIVED",
    metadata: { conversationId, language: incomingLang },
    prisma,
  });

  // Build minimized, PII-free context & extract validated outcome.
  const context = await buildConversationContext(conversationId, prisma);
  const { result, internalAddress, status: outcomeStatus } = await extractOutcome(
    text,
    context,
    now,
    structuredAddress
  );

  await appendTimelineEvent({
    shipmentId: conversation.shipmentId,
    eventType: "INTENT_CLASSIFIED",
    metadata: { conversationId, intent: result.intent, language: result.language },
    prisma,
  });

  const structuredData = {
    ...result.entities,
    ...(internalAddress?.line1 ? { line1: internalAddress.line1 } : {}),
    ...(internalAddress?.landmark ? { landmark: internalAddress.landmark } : {}),
    ...(internalAddress?.pincode ? { pincode: internalAddress.pincode } : {}),
    ...(internalAddress?.city ? { city: internalAddress.city } : {}),
  };

  // Persist the outcome BEFORE any TMS write so we have a stable outcome.id for Idempotency-Key.
  const outcomeRecord = await prisma.outcome.create({
    data: {
      conversationId,
      intent: result.intent,
      status: outcomeStatus,
      structuredData,
      missingFields: result.missingFields,
    },
  });

  let responseText = buildCustomerResponse(result);
  let nextConversationStatus = CONVERSATION_STATES.ACTIVE;
  let actionExecution = null;
  const action = outcomeStatus === "PENDING_ACTION"
    ? buildActionFromOutcome(result.intent, structuredData, conversation.shipment)
    : null;
  const actionAllowed = !action || isActionAllowed(
    normalizeReasonCode(conversation.shipment.latestNdrReason),
    action.type,
    conversation.shipment.shipmentStatus
  );

  if (result.intent === "ABUSIVE") {
    nextConversationStatus = CONVERSATION_STATES.CLOSED;
  } else if (outcomeStatus === "PENDING_ACTION") {
    nextConversationStatus = CONVERSATION_STATES.PENDING_ACTION;

    const tmsClient =
      tmsClientOverride ??
      (conversation.encryptedTmsKey
        ? createTmsClient({ apiKey: decryptSecret(conversation.encryptedTmsKey) })
        : null);

    if (action && !actionAllowed) {
      responseText = "We can't complete that action for this shipment. Please contact support.";
      nextConversationStatus = CONVERSATION_STATES.ESCALATED;
      actionExecution = { status: "FAILED", code: "ACTION_NOT_ALLOWED" };
      await prisma.outcome.update({
        where: { id: outcomeRecord.id },
        data: { status: "FAILED" },
      });
      await appendTimelineEvent({
        shipmentId: conversation.shipmentId,
        eventType: "ACTION_REJECTED_BY_POLICY",
        metadata: { conversationId, outcomeId: outcomeRecord.id, actionType: action.type },
        prisma,
      });
    } else if (action && tmsClient) {
      await appendTimelineEvent({
        shipmentId: conversation.shipmentId,
        eventType: "OUTCOME_VALIDATED",
        metadata: { conversationId, outcomeId: outcomeRecord.id, actionType: action.type },
        prisma,
      });

      actionExecution = await executeAction({
        tmsClient,
        shipmentId: conversation.shipmentId,
        awb: conversation.shipment.awb,
        conversationId,
        outcomeId: outcomeRecord.id,
        action,
        prisma,
        now,
      });

      responseText = formatVerifiedActionReply(result.intent, result.language, actionExecution, {
        date: structuredData.preferredDate,
        slot: structuredData.preferredSlot,
        pincode: structuredData.pincode,
      });

      if (actionExecution.status === "SUCCEEDED") {
        nextConversationStatus = CONVERSATION_STATES.RESOLVED;
        await prisma.outcome.update({
          where: { id: outcomeRecord.id },
          data: { status: "SUCCEEDED" },
        });
        await appendTimelineEvent({
          shipmentId: conversation.shipmentId,
          eventType: "CONVERSATION_RESOLVED",
          metadata: { conversationId, actionId: actionExecution.actionId },
          prisma,
        });
      } else if (actionExecution.status === "RECONCILIATION_REQUIRED") {
        nextConversationStatus = CONVERSATION_STATES.PENDING_ACTION;
        await prisma.outcome.update({
          where: { id: outcomeRecord.id },
          data: { status: "RECONCILIATION_REQUIRED" },
        });
      } else if (actionExecution.code === "PINCODE_NOT_SERVICEABLE") {
        nextConversationStatus = CONVERSATION_STATES.COLLECTING_DETAILS;
        await prisma.outcome.update({
          where: { id: outcomeRecord.id },
          data: { status: "COLLECTING", missingFields: ["pincode"] },
        });
      } else {
        nextConversationStatus = CONVERSATION_STATES.ESCALATED;
        await prisma.outcome.update({
          where: { id: outcomeRecord.id },
          data: { status: "FAILED" },
        });
      }
    }
  } else if (outcomeStatus === "AWAITING_CONFIRMATION") {
    nextConversationStatus = CONVERSATION_STATES.WAITING_FOR_CUSTOMER;
  } else if (outcomeStatus === "COLLECTING") {
    nextConversationStatus = CONVERSATION_STATES.COLLECTING_DETAILS;
  }

  await prisma.$transaction(async (tx) => {
    await tx.conversation.update({
      where: { id: conversationId },
      data: {
        status: nextConversationStatus,
        language: result.language,
        pendingAction:
          nextConversationStatus === CONVERSATION_STATES.PENDING_ACTION ? result.intent : null,
        lastMessageAt: new Date(),
        ...(nextConversationStatus === CONVERSATION_STATES.CLOSED ||
        nextConversationStatus === CONVERSATION_STATES.RESOLVED
          ? { closedAt: new Date() }
          : {}),
      },
    });

    await tx.message.create({
      data: {
        conversationId,
        sender: "AGENT",
        text: responseText,
        detectedLanguage: result.language,
      },
    });
  });

  return {
    messages: [{ text: responseText }],
    status: nextConversationStatus,
    outcome: result,
    outcomeStatus,
    actionExecution,
  };
}
