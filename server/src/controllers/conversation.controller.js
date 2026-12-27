import prisma from "../config/database.js";
import { createRecoveryConversation } from "../services/conversation/conversationService.js";
import { processCustomerMessage } from "../services/agent/agentOrchestrator.js";
import { env } from "../config/env.js";
import { isActionAllowed } from "../services/security/actionPolicy.js";
import { normalizeReasonCode } from "../services/conversation/reasonWorkflow.js";

export async function listConversations(req, res, next) {
  try {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
    const where = {};
    if (req.query.status) where.status = String(req.query.status);

    const conversations = await prisma.conversation.findMany({
      where,
      orderBy: { lastMessageAt: "desc" },
      take: limit,
      select: {
        id: true,
        status: true,
        language: true,
        controlMode: true,
        pendingAction: true,
        lastMessageAt: true,
        startedAt: true,
        closedAt: true,
        shipment: {
          select: {
            awb: true,
            brand: true,
            latestNdrReason: true,
            shipmentStatus: true,
            paymentMode: true,
            city: true,
          },
        },
        _count: { select: { messages: true, outcomes: true } },
      },
    });

    res.json({ data: conversations });
  } catch (err) {
    next(err);
  }
}

export async function getConversation(req, res, next) {
  try {
    const { id } = req.params;
    const conversation = await prisma.conversation.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        language: true,
        controlMode: true,
        pendingAction: true,
        lastMessageAt: true,
        reminderCount: true,
        reminderSentAt: true,
        startedAt: true,
        closedAt: true,
        shipment: {
          select: {
            id: true,
            awb: true,
            brand: true,
            latestNdrReason: true,
            shipmentStatus: true,
            paymentMode: true,
            codAmount: true,
            city: true,
            pincode: true,
            optedOut: true,
          },
        },
        messages: { orderBy: { createdAt: "asc" } },
        outcomes: { orderBy: { createdAt: "desc" } },
      },
    });

    if (!conversation) {
      return res.status(404).json({ error: `Conversation ${id} not found` });
    }

    return res.json({ conversation });
  } catch (err) {
    return next(err);
  }
}

export async function startConversation(req, res, next) {
  try {
    const { awb, language } = req.body ?? {};
    if (!awb) {
      return res.status(400).json({ error: "awb is required" });
    }

    const shipment = await prisma.shipment.findUnique({ where: { awb: String(awb).trim() } });
    if (!shipment) {
      return res.status(404).json({ error: `Shipment ${awb} not found in local DB` });
    }

    const result = await createRecoveryConversation({
      shipment,
      apiKey: env.NODE_ENV === "test" ? null : env.TMS_API_KEY || null,
      preferredLanguage: language ?? null,
    });

    const ndrReason = normalizeReasonCode(shipment.latestNdrReason);
    const availableActions = [
      "RESCHEDULE_DELIVERY",
      "ADDRESS_UPDATE",
      "SWITCH_TO_PREPAID",
      "CUSTOMER_REFUSAL",
      "OPT_OUT",
    ].filter((action) => isActionAllowed(ndrReason, action, shipment.shipmentStatus));
    return res.status(201).json({
      ...result,
      ndrReason,
      availableActions,
    });
  } catch (err) {
    return next(err);
  }
}

export async function postConversationMessage(req, res, next) {
  try {
    const { id } = req.params;
    const { text } = req.body ?? {};
    if (!text || typeof text !== "string" || !text.trim()) {
      return res.status(400).json({ error: "A valid text message is required" });
    }

    const result = await processCustomerMessage(id, text.trim());
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}
