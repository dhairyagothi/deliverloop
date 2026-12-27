import { z } from "zod";
import prisma from "../config/database.js";
import { processCustomerMessage } from "../services/agent/agentOrchestrator.js";
import { normalizeReasonCode } from "../services/conversation/reasonWorkflow.js";
import { isActionAllowed } from "../services/security/actionPolicy.js";
import { formatIstDateOffset } from "../utils/dateParser.js";
import { validateReattemptDate } from "../utils/dateRules.js";

const AddressSchema = z.object({
  line1: z.string().trim().min(3).max(200),
  landmark: z.string().trim().min(2).max(150),
  city: z.string().trim().min(2).max(100),
  pincode: z.string().regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit Indian pincode"),
}).strict();

const CONFIRMABLE_INTENTS = {
  RESCHEDULE_DELIVERY: "RESCHEDULE_DELIVERY",
  ADDRESS_UPDATE: "ADDRESS_UPDATE",
  SWITCH_TO_PREPAID: "SWITCH_TO_PREPAID",
  CUSTOMER_REFUSAL: "CUSTOMER_REFUSAL",
  NOT_ORDERED: "CUSTOMER_REFUSAL",
};

function invalidRequest(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function getOption(optionId, now) {
  const options = {
    RESCHEDULE: { action: "RESCHEDULE_DELIVERY", text: "Reschedule delivery" },
    RETURN_ORDER: { action: "CUSTOMER_REFUSAL", text: "Cancel it and send it back as RTO" },
    RECEIVE_ORDER: {
      action: "RESCHEDULE_DELIVERY",
      text: "I still want my order. Please reschedule delivery.",
    },
    UPDATE_ADDRESS: { action: "ADDRESS_UPDATE", text: "Update delivery address" },
    SWITCH_PREPAID: { action: "SWITCH_TO_PREPAID", text: "Switch to prepaid" },
    COD_RESCHEDULE: { action: "RESCHEDULE_DELIVERY", text: "Choose another delivery slot" },
    STOP: { action: "OPT_OUT", text: "STOP" },
  };

  if (options[optionId]) return options[optionId];

  const dateMatch = /^DATE_([0-3])$/.exec(optionId);
  if (dateMatch) {
    const offset = Number(dateMatch[1]);
    const date = formatIstDateOffset(offset, now);
    if (date.isSunday) throw invalidRequest("Sunday reattempts are not permitted");
    validateReattemptDate(date.date, now);
    return {
      action: "RESCHEDULE_DELIVERY",
      text: ["today", "tomorrow", "day after tomorrow", "in 3 days"][offset],
    };
  }

  const slotMatch = /^SLOT_(MORNING|AFTERNOON|EVENING)$/.exec(optionId);
  if (slotMatch) {
    return {
      action: "RESCHEDULE_DELIVERY",
      text: slotMatch[1].toLowerCase(),
    };
  }

  return null;
}

async function cancelPendingRequest(conversation, latestOutcome, requestId) {
  if (!["AWAITING_CONFIRMATION", "COLLECTING", "PENDING_ACTION"].includes(latestOutcome?.status)) {
    throw invalidRequest("There is no pending confirmation to cancel", 409);
  }

  const reply = "Okay, I haven't submitted this request. You can choose another option.";
  await prisma.$transaction(async (tx) => {
    await tx.outcome.update({
      where: { id: latestOutcome.id },
      data: { status: "CANCELLED" },
    });
    await tx.conversation.update({
      where: { id: conversation.id },
      data: { status: "ACTIVE", pendingAction: null, lastMessageAt: new Date() },
    });
    await tx.message.createMany({
      data: [
        {
          conversationId: conversation.id,
          sender: "CUSTOMER",
          externalMessageId: `quick:${requestId}`,
          text: "Cancel this request",
        },
        { conversationId: conversation.id, sender: "AGENT", text: reply },
      ],
    });
  });

  return { messages: [{ text: reply }], status: "ACTIVE", outcomeStatus: "CANCELLED" };
}

export async function postQuickReply(req, res, next) {
  try {
    const { id } = req.params;
    const optionId = typeof req.body?.optionId === "string" ? req.body.optionId : "";
    const requestId = typeof req.body?.requestId === "string" ? req.body.requestId.trim() : "";
    if (!requestId || requestId.length > 100) {
      throw invalidRequest("A requestId is required");
    }

    const conversation = await prisma.conversation.findUnique({
      where: { id },
      include: { shipment: true },
    });
    if (!conversation) throw invalidRequest(`Conversation ${id} not found`, 404);

    const externalMessageId = `quick:${requestId}`;
    const duplicate = await prisma.message.findUnique({
      where: { externalMessageId },
      select: { id: true },
    });
    if (duplicate) {
      return res.status(200).json({ messages: [], deduplicated: true });
    }

    const latestOutcome = await prisma.outcome.findFirst({
      where: { conversationId: id },
      orderBy: { createdAt: "desc" },
    });

    if (optionId === "CANCEL") {
      return res.status(200).json(
        await cancelPendingRequest(conversation, latestOutcome, requestId)
      );
    }

    let selection;
    if (optionId === "CONFIRM") {
      const action = latestOutcome && CONFIRMABLE_INTENTS[latestOutcome.intent];
      if (latestOutcome?.status !== "AWAITING_CONFIRMATION" || !action) {
        throw invalidRequest("There is no pending action to confirm", 409);
      }
      selection = { action, text: "Yes" };
    } else if (optionId === "ADDRESS_FORM") {
      const address = AddressSchema.safeParse(req.body?.address);
      if (!address.success) {
        throw invalidRequest(address.error.issues[0]?.message || "Invalid address");
      }
      selection = {
        action: "ADDRESS_UPDATE",
        text: "Update address",
        structuredAddress: address.data,
      };
    } else {
      selection = getOption(optionId, new Date());
      if (!selection) throw invalidRequest("Unsupported quick reply");
    }

    const allowed = isActionAllowed(
      normalizeReasonCode(conversation.shipment.latestNdrReason),
      selection.action,
      conversation.shipment.shipmentStatus
    );
    if (!allowed) throw invalidRequest("This option is not available for this shipment", 403);

    const result = await processCustomerMessage(id, selection.text, {
      externalMessageId,
      structuredAddress: selection.structuredAddress ?? null,
    });
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}
