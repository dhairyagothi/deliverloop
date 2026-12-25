import { Router } from "express";
import prisma from "../../config/database.js";
import { env } from "../../config/env.js";
import { hashPhone } from "../../utils/crypto.js";
import { createRecoveryConversation, syncShipmentNdrByAwb } from "../../services/conversation/conversationService.js";
import { processCustomerMessage } from "../../services/agent/agentOrchestrator.js";
import { sendWhatsAppMessage } from "./whatsappService.js";
import { logger } from "../../utils/logger.js";

const router = Router();

function escapeXml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function twimlReply(messages = []) {
  const body = messages
    .filter((m) => m?.text)
    .map((m) => `<Message>${escapeXml(m.text)}</Message>`)
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?><Response>${body}</Response>`;
}

export async function handleInboundWhatsApp({ from, body, messageSid, prismaClient = prisma }) {
  const text = String(body || "").trim();
  const senderHash = hashPhone(from);

  // Deduplicate retried Twilio webhook deliveries via externalMessageId (MessageSid)
  if (messageSid) {
    const existing = await prismaClient.message.findUnique({
      where: { externalMessageId: String(messageSid) },
      select: { id: true },
    });
    if (existing) {
      return { deduplicated: true, messages: [] };
    }
  }

  // Optional allowlist for personal-phone sandbox testing
  if (env.WHATSAPP_TEST_ALLOWLIST) {
    const allowed = env.WHATSAPP_TEST_ALLOWLIST.split(",").map((s) => s.trim()).filter(Boolean);
    if (allowed.length > 0 && !allowed.includes(from)) {
      logger.warn("Blocked unauthorized WhatsApp sender outside allowlist");
      return { messages: [] };
    }
  }

  // Check for START <AWB> command to bind a WhatsApp session to a shipment
  const startMatch = text.match(/^START\s+([A-Z0-9_-]{4,32})$/i);
  if (startMatch) {
    const awb = startMatch[1].toUpperCase();
    let shipment = await prismaClient.shipment.findUnique({ where: { awb } });
    if (!shipment && env.TMS_API_KEY) {
      shipment = await syncShipmentNdrByAwb({ awb, apiKey: env.TMS_API_KEY, prisma: prismaClient });
    }
    if (!shipment) {
      return {
        messages: [{ text: `Sorry, we couldn't find shipment ${awb}. Please check the AWB and try again.` }],
      };
    }

    const started = await createRecoveryConversation({
      shipment,
      apiKey: env.TMS_API_KEY || null,
      prisma: prismaClient,
    });

    await prismaClient.conversation.update({
      where: { id: started.conversationId },
      data: { channel: "WHATSAPP", externalUserIdHash: senderHash },
    });

    return { conversationId: started.conversationId, messages: started.messages };
  }

  // Otherwise locate the most recent active WhatsApp conversation for this sender
  const activeConv = await prismaClient.conversation.findFirst({
    where: {
      channel: "WHATSAPP",
      externalUserIdHash: senderHash,
      status: { notIn: ["RESOLVED", "CLOSED", "OPTED_OUT"] },
    },
    orderBy: { lastMessageAt: "desc" },
  });

  if (!activeConv) {
    return {
      messages: [
        { text: "To begin a delivery recovery chat, please send: START <YOUR_AWB>" },
      ],
    };
  }

  // Route through the EXACT SAME DeliverLoop AI orchestrator as web chat & evaluator!
  const result = await processCustomerMessage(activeConv.id, text, {
    prisma: prismaClient,
    externalMessageId: messageSid || null,
  });

  return { conversationId: activeConv.id, messages: result.messages, status: result.status };
}

router.post("/whatsapp", async (req, res, next) => {
  try {
    const { From, Body, MessageSid } = req.body ?? {};
    if (!From || !Body) {
      return res.status(400).send("Invalid Twilio webhook payload");
    }

    const result = await handleInboundWhatsApp({
      from: String(From),
      body: String(Body),
      messageSid: MessageSid ? String(MessageSid) : null,
    });

    // For live Twilio accounts with credentials, outbound TwiML responds immediately inside the webhook.
    if (env.ENABLE_WHATSAPP_CHANNEL && req.query.async === "true" && result.messages?.length) {
      for (const msg of result.messages) {
        await sendWhatsAppMessage({ to: String(From), text: msg.text });
      }
      return res.type("text/xml").status(200).send(twimlReply([]));
    }

    return res.type("text/xml").status(200).send(twimlReply(result.messages));
  } catch (err) {
    return next(err);
  }
});

export default router;
