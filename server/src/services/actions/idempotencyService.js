import defaultPrisma from "../../config/database.js";
import { encryptSecret } from "../../utils/crypto.js";

export async function findExistingAction(idempotencyKey, prisma = defaultPrisma) {
  return prisma.operationalAction.findUnique({ where: { idempotencyKey } });
}

export async function createOrGetPendingAction(
  { shipmentId, conversationId = null, actionType, idempotencyKey, payload, summary = {} },
  prisma = defaultPrisma
) {
  const existing = await findExistingAction(idempotencyKey, prisma);
  if (existing) {
    return { record: existing, created: false };
  }

  const requestPayloadEncrypted = payload ? encryptSecret(JSON.stringify(payload)) : null;

  try {
    const record = await prisma.operationalAction.create({
      data: {
        shipmentId,
        conversationId,
        actionType,
        idempotencyKey,
        status: "PENDING",
        requestPayloadEncrypted,
        requestSummary: summary,
      },
    });
    return { record, created: true };
  } catch (error) {
    // Handle concurrent unique constraint collision gracefully
    if (error?.code === "P2002") {
      const winner = await findExistingAction(idempotencyKey, prisma);
      if (winner) return { record: winner, created: false };
    }
    throw error;
  }
}
