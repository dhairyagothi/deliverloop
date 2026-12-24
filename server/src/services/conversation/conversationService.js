import defaultPrisma from "../../config/database.js";
import { createTmsClient, fetchNdrPage, fetchShipmentByAwb } from "../tms/shipmentService.js";
import { saveNdrRecord } from "../ingestion/ndrIngestionService.js";
import { normalizeNdr } from "../ingestion/ndrNormalizer.js";
import { getOpeningMessage, normalizeOpeningLanguage } from "./reasonWorkflow.js";
import { CONVERSATION_STATES } from "./conversationState.js";
import { encryptSecret } from "../../utils/crypto.js";
import { isCustomerOptedOut } from "../security/optOutService.js";
import { TEMPLATES } from "../agent/responseGenerator.js";

/**
 * Fetches an NDR record for a specific AWB using the supplied TMS API key,
 * persists/updates the local Shipment record, and returns it.
 */
export async function syncShipmentNdrByAwb({ awb, apiKey, prisma = defaultPrisma }) {
  const client = createTmsClient({ apiKey });

  // First try GET /v1/ndr?awb=...
  const ndrPage = await fetchNdrPage({ status: "open", awb, page: 1, perPage: 10, client });
  if (ndrPage.items.length > 0) {
    const normalized = normalizeNdr(ndrPage.items[0]);
    const { shipment } = await saveNdrRecord(normalized, prisma);
    return shipment;
  }

  // Fallback to GET /v1/shipments/{awb}
  const tmsShipment = await fetchShipmentByAwb(awb, { client });
  if (!tmsShipment || !tmsShipment.awb) {
    const err = new Error(`Shipment ${awb} not found in TMS`);
    err.status = 404;
    throw err;
  }

  const lastFailure = Array.isArray(tmsShipment.timeline)
    ? [...tmsShipment.timeline].reverse().find((e) => e.event === "DELIVERY_FAILED")
    : null;

  return prisma.shipment.upsert({
    where: { awb: tmsShipment.awb },
    update: {
      brand: tmsShipment.brand ?? undefined,
      shipmentStatus: tmsShipment.status ?? undefined,
      paymentMode: tmsShipment.payment_mode ?? undefined,
      codAmount: tmsShipment.cod_amount ?? undefined,
      latestNdrReason: lastFailure?.detail ?? undefined,
      city: tmsShipment.address?.city ?? undefined,
      pincode: tmsShipment.address?.pincode ?? undefined,
      optedOut: Boolean(tmsShipment.opted_out),
    },
    create: {
      awb: tmsShipment.awb,
      brand: tmsShipment.brand ?? null,
      shipmentStatus: tmsShipment.status ?? "NDR",
      paymentMode: tmsShipment.payment_mode ?? null,
      codAmount: tmsShipment.cod_amount ?? null,
      latestNdrReason: lastFailure?.detail ?? "CUSTOMER_NOT_REACHABLE",
      city: tmsShipment.address?.city ?? null,
      pincode: tmsShipment.address?.pincode ?? null,
      optedOut: Boolean(tmsShipment.opted_out),
    },
  });
}

/**
 * Starts a persistent recovery conversation for a shipment and generates its opening message.
 */
export async function createRecoveryConversation({
  shipment,
  apiKey = null,
  preferredLanguage = null,
  prisma = defaultPrisma,
}) {
  const optedOut = await isCustomerOptedOut(shipment, prisma);
  const lang = normalizeOpeningLanguage(preferredLanguage ?? shipment.preferredLanguage);

  const openingText = optedOut
    ? TEMPLATES.OPT_OUT[lang] || TEMPLATES.OPT_OUT.ENGLISH
    : getOpeningMessage(shipment.latestNdrReason, lang);

  const initialStatus = optedOut
    ? CONVERSATION_STATES.OPTED_OUT
    : CONVERSATION_STATES.ACTIVE;

  const encryptedTmsKey = apiKey ? encryptSecret(apiKey) : null;
  const now = new Date();
  const reminderDueAt = optedOut ? null : new Date(now.getTime() + 60 * 60 * 1000);

  const conversation = await prisma.$transaction(async (tx) => {
    const conv = await tx.conversation.create({
      data: {
        shipmentId: shipment.id,
        status: initialStatus,
        language: lang,
        controlMode: "AI",
        encryptedTmsKey,
        lastMessageAt: now,
        reminderDueAt,
        ...(optedOut ? { closedAt: now } : {}),
      },
    });

    await tx.message.create({
      data: {
        conversationId: conv.id,
        sender: "AGENT",
        text: openingText,
        detectedLanguage: lang,
      },
    });

    return conv;
  });

  return {
    conversationId: conversation.id,
    status: conversation.status,
    language: lang,
    messages: [{ text: openingText }],
  };
}
