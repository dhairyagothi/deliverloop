import defaultPrisma from "../config/database.js";
import { decryptSecret } from "../utils/crypto.js";
import { createTmsClient } from "../services/tms/shipmentService.js";
import { reconcileAction } from "../services/reliability/reconciliationService.js";
import { appendTimelineEvent } from "../services/timeline/timelineService.js";
import { executeAction } from "../services/actions/actionExecutor.js";

/**
 * Reconciles actions stuck in RECONCILIATION_REQUIRED or PENDING after a crash/timeout.
 */
export async function runActionRecoverySweep({ prisma = defaultPrisma, maxItems = 20 } = {}) {
  const actions = await prisma.operationalAction.findMany({
    where: {
      status: { in: ["RECONCILIATION_REQUIRED", "PENDING"] },
    },
    include: { shipment: true },
    orderBy: { updatedAt: "asc" },
    take: maxItems,
  });

  let reconciled = 0;
  let retried = 0;
  let stillUncertain = 0;

  for (const record of actions) {
    if (!record.conversationId || !record.requestPayloadEncrypted) {
      stillUncertain += 1;
      continue;
    }

    const conversation = await prisma.conversation.findUnique({
      where: { id: record.conversationId },
    });
    if (!conversation?.encryptedTmsKey) {
      stillUncertain += 1;
      continue;
    }

    const apiKey = decryptSecret(conversation.encryptedTmsKey);
    const tmsClient = createTmsClient({ apiKey });
    const payload = JSON.parse(decryptSecret(record.requestPayloadEncrypted));
    const action = { type: record.actionType, payload };

    const check = await reconcileAction({
      tmsClient,
      awb: record.shipment.awb,
      action,
    });

    if (check.status === "APPLIED") {
      await prisma.operationalAction.update({
        where: { id: record.id },
        data: {
          status: "SUCCEEDED",
          lastError: null,
          responseSummary: { ok: true, reconciledByWorker: true },
          completedAt: new Date(),
        },
      });
      await appendTimelineEvent({
        shipmentId: record.shipmentId,
        eventType: "TMS_WRITEBACK_RECONCILED",
        metadata: { actionId: record.id, actionType: record.actionType },
        prisma,
      });
      reconciled += 1;
    } else if (check.status === "NOT_APPLIED") {
      // Extract original outcomeId isn't needed for idempotencyKey because
      // we can call reconcile + retry directly via the record's existing key.
      retried += 1;
      await executeAction({
        tmsClient,
        shipmentId: record.shipmentId,
        awb: record.shipment.awb,
        conversationId: record.conversationId,
        outcomeId: record.id,
        action,
        prisma,
      });
    } else {
      stillUncertain += 1;
    }
  }

  return { checked: actions.length, reconciled, retried, stillUncertain };
}
