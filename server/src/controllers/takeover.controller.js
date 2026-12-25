import prisma from "../config/database.js";
import { appendTimelineEvent } from "../services/timeline/timelineService.js";
import { isTerminalState } from "../services/conversation/conversationState.js";

export async function getTakeoverStatus(req, res, next) {
  try {
    const { id } = req.params;
    const conv = await prisma.conversation.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        controlMode: true,
        humanTakeovers: { orderBy: { takenAt: "desc" }, take: 5 },
      },
    });
    if (!conv) return res.status(404).json({ error: "Conversation not found" });
    return res.json({
      controlMode: conv.controlMode,
      status: conv.status,
      activeTakeover: conv.humanTakeovers.find((t) => t.status === "ACTIVE") ?? null,
      history: conv.humanTakeovers,
    });
  } catch (err) {
    return next(err);
  }
}

export async function takeoverConversation(req, res, next) {
  try {
    const { id } = req.params;
    const operatorId = req.body?.operatorId || "ops_default";
    const reason = String(req.body?.reason || "Manual intervention").slice(0, 300);

    const result = await prisma.$transaction(async (tx) => {
      const conversation = await tx.conversation.findUnique({ where: { id } });
      if (!conversation) {
        const err = new Error("Conversation not found");
        err.status = 404;
        throw err;
      }
      if (isTerminalState(conversation.status)) {
        const err = new Error(`Cannot take over conversation in terminal status: ${conversation.status}`);
        err.status = 409;
        throw err;
      }
      if (conversation.controlMode === "HUMAN") {
        const err = new Error("Conversation is already under human control");
        err.status = 409;
        throw err;
      }

      const claimed = await tx.conversation.updateMany({
        where: { id, controlMode: "AI" },
        data: { controlMode: "HUMAN", status: "HUMAN_TAKEOVER", reminderDueAt: null },
      });
      if (claimed.count === 0) {
        const err = new Error("Conversation takeover conflicted with another operator");
        err.status = 409;
        throw err;
      }

      const takeover = await tx.humanTakeover.create({
        data: { conversationId: id, operatorId, status: "ACTIVE", reason },
      });

      await appendTimelineEvent({
        shipmentId: conversation.shipmentId,
        eventType: "HUMAN_TAKEOVER",
        description: reason,
        metadata: { conversationId: id, operatorId },
        prisma: tx,
      });

      return takeover;
    });

    return res.json({ success: true, takeoverId: result.id, controlMode: "HUMAN", status: "HUMAN_TAKEOVER" });
  } catch (err) {
    return next(err);
  }
}

export async function releaseConversation(req, res, next) {
  try {
    const { id } = req.params;
    const result = await prisma.$transaction(async (tx) => {
      const conversation = await tx.conversation.findUnique({ where: { id } });
      if (!conversation) {
        const err = new Error("Conversation not found");
        err.status = 404;
        throw err;
      }
      if (conversation.status === "OPTED_OUT" || conversation.status === "CLOSED" || conversation.status === "RESOLVED") {
        const err = new Error(`Cannot resume automation for ${conversation.status} conversation`);
        err.status = 409;
        throw err;
      }

      await tx.humanTakeover.updateMany({
        where: { conversationId: id, status: "ACTIVE" },
        data: { status: "RELEASED", releasedAt: new Date() },
      });

      const updated = await tx.conversation.update({
        where: { id },
        data: { controlMode: "AI", status: "ACTIVE" },
      });

      await appendTimelineEvent({
        shipmentId: conversation.shipmentId,
        eventType: "HUMAN_TAKEOVER_RELEASED",
        metadata: { conversationId: id },
        prisma: tx,
      });

      return updated;
    });

    return res.json({ success: true, controlMode: result.controlMode, status: result.status });
  } catch (err) {
    return next(err);
  }
}

export async function sendOperatorMessage(req, res, next) {
  try {
    const { id } = req.params;
    const text = String(req.body?.text || "").trim();
    const operatorId = req.body?.operatorId || "ops_default";

    if (!text) {
      return res.status(400).json({ error: "text is required" });
    }

    const conv = await prisma.conversation.findUnique({ where: { id } });
    if (!conv) return res.status(404).json({ error: "Conversation not found" });
    if (conv.status === "OPTED_OUT") {
      return res.status(409).json({ error: "Customer has opted out (STOP); messaging is blocked" });
    }
    if (conv.controlMode !== "HUMAN") {
      return res.status(409).json({ error: "Take over the conversation before sending operator messages" });
    }

    const message = await prisma.message.create({
      data: {
        conversationId: id,
        sender: "OPERATOR",
        operatorId,
        text,
        detectedLanguage: conv.language || "ENGLISH",
      },
    });

    await prisma.conversation.update({
      where: { id },
      data: { lastMessageAt: new Date() },
    });

    return res.status(201).json({ message });
  } catch (err) {
    return next(err);
  }
}
