import defaultPrisma from "../../config/database.js";

const OPT_OUT_PATTERNS = [
  /^\s*stop\s*[.!।]*\s*$/i,
  /^\s*unsubscribe\s*[.!।]*\s*$/i,
  /\bstop\s+(?:messaging|messages|texting|sending)\b/i,
  /\bstop\b.*\bband\s+karo\b/i,
  /\b(?:message|bhejna)\s+band\s+karo\b/i,
  /\bopt\s*-?\s*out\b/i,
  /\bdo\s+not\s+message\b/i,
  /\bdon'?t\s+message\b/i,
  /मैसेज\s+बंद/,
  /रोकें|रोको/,
  /செய்தி\s+அனுப்ப\s+வேண்டாம்|நிறுத்து/,
];

export function isOptOutMessage(text) {
  const s = String(text || "").trim();
  if (!s) return false;
  return OPT_OUT_PATTERNS.some((re) => re.test(s));
}

export async function isCustomerOptedOut(shipment, prisma = defaultPrisma) {
  if (shipment?.optedOut) return true;
  if (!shipment?.customerPhoneHash) return false;
  const record = await prisma.optOut.findUnique({
    where: { phoneHash: shipment.customerPhoneHash },
  });
  return Boolean(record);
}

/**
 * Checks if `text` is a STOP / opt-out request.
 * If so, marks the conversation OPTED_OUT, marks the shipment optedOut=true,
 * and records the customer phone hash in OptOut so future conversations stay suppressed.
 */
export async function processOptOut(
  conversation,
  text,
  prisma = defaultPrisma,
  externalMessageId = null
) {
  if (!isOptOutMessage(text)) {
    return false;
  }

  const shipment = await prisma.shipment.findUnique({
    where: { id: conversation.shipmentId },
  });

  await prisma.$transaction(async (tx) => {
    await tx.conversation.update({
      where: { id: conversation.id },
      data: {
        status: "OPTED_OUT",
        pendingAction: "OPT_OUT",
        lastMessageAt: new Date(),
        closedAt: new Date(),
      },
    });

    await tx.shipment.update({
      where: { id: conversation.shipmentId },
      data: { optedOut: true },
    });

    if (shipment?.customerPhoneHash) {
      await tx.optOut.upsert({
        where: { phoneHash: shipment.customerPhoneHash },
        update: {},
        create: {
          phoneHash: shipment.customerPhoneHash,
          reason: "CUSTOMER_STOP",
        },
      });
    }

    await tx.message.create({
      data: {
        conversationId: conversation.id,
        sender: "CUSTOMER",
        externalMessageId: externalMessageId ? String(externalMessageId) : null,
        text,
        detectedLanguage: null,
      },
    });

    await tx.outcome.create({
      data: {
        conversationId: conversation.id,
        intent: "OPT_OUT",
        status: "PENDING_ACTION",
        structuredData: { action: "opt_out" },
        missingFields: [],
      },
    });
  });

  return true;
}
