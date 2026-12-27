import defaultPrisma from "../../config/database.js";
import { generateIdempotencyKey } from "../../utils/operationKey.js";
import { createOrGetPendingAction } from "./idempotencyService.js";
import { dispatchTmsAction } from "./actionFactory.js";
import { reconcileAction, verifyTmsAction } from "../reliability/reconciliationService.js";
import { appendTimelineEvent } from "../timeline/timelineService.js";
import { TmsError } from "../tms/tmsClient.js";

function buildRedactedSummary(action) {
  if (!action) return {};
  if (action.type === "RESCHEDULE_DELIVERY") {
    return { date: action.payload?.date, slot: action.payload?.slot };
  }
  if (action.type === "ADDRESS_UPDATE") {
    // Intentionally omit raw street address line1 from JSON summary.
    return { city: action.payload?.city, pincode: action.payload?.pincode };
  }
  if (action.type === "SWITCH_TO_PREPAID") {
    return { mode: "prepaid" };
  }
  if (action.type === "CUSTOMER_REFUSAL" || action.type === "NOT_ORDERED") {
    return { reason: "CUSTOMER_CONFIRMED_RTO" };
  }
  return {};
}

/**
 * Executes a validated operational action against the TMS with:
 * - Stable SHA-256 Idempotency-Key per logical outcome
 * - Encrypted payload persistence before the external write
 * - Atomic claiming via updateMany
 * - Lost-response reconciliation against GET /v1/shipments/{awb}
 * - Timeline logging without exposing PII or API keys
 */
export async function executeAction({
  tmsClient,
  shipmentId,
  awb,
  conversationId = null,
  outcomeId,
  action,
  verifyFn = verifyTmsAction,
  prisma = defaultPrisma,
  now = new Date(),
}) {
  const idempotencyKey = generateIdempotencyKey({
    shipmentId,
    actionType: action.type,
    outcomeId,
  });

  // 1. Find or atomically create persistent PENDING action BEFORE external TMS call.
  const { record: initialRecord } = await createOrGetPendingAction(
    {
      shipmentId,
      conversationId,
      actionType: action.type,
      idempotencyKey,
      payload: action.payload ?? {},
      summary: buildRedactedSummary(action),
    },
    prisma
  );

  if (initialRecord.status === "SUCCEEDED") {
    return {
      status: "SUCCEEDED",
      actionId: initialRecord.id,
      idempotencyKey,
      reused: true,
    };
  }

  // 2. Atomically claim the action so concurrent workers cannot double-execute.
  const claimed = await prisma.operationalAction.updateMany({
    where: {
      id: initialRecord.id,
      status: { in: ["PENDING", "RECONCILIATION_REQUIRED"] },
    },
    data: {
      status: "IN_PROGRESS",
      retryCount: { increment: 1 },
    },
  });

  if (claimed.count === 0) {
    return {
      status: initialRecord.status,
      actionId: initialRecord.id,
      idempotencyKey,
      reused: true,
    };
  }

  await appendTimelineEvent({
    shipmentId,
    eventType: "TMS_WRITEBACK_STARTED",
    metadata: { actionId: initialRecord.id, actionType: action.type },
    prisma,
  });

  try {
    const tmsResponse = await dispatchTmsAction({
      tmsClient,
      awb,
      action,
      idempotencyKey,
      now,
    });

    await prisma.operationalAction.update({
      where: { id: initialRecord.id },
      data: {
        status: "SUCCEEDED",
        responseSummary: {
          ok: true,
          status: tmsResponse?.status ?? null,
        },
        lastError: null,
        completedAt: new Date(),
      },
    });

    await appendTimelineEvent({
      shipmentId,
      eventType: "TMS_WRITEBACK_CONFIRMED",
      metadata: { actionId: initialRecord.id, actionType: action.type },
      prisma,
    });

    return {
      status: "SUCCEEDED",
      actionId: initialRecord.id,
      idempotencyKey,
      response: tmsResponse,
    };
  } catch (error) {
    // Definitive client-side / 4xx rejection (e.g. unserviceable pincode or invalid date)
    const isDefinitive4xx =
      (error instanceof TmsError && error.status >= 400 && error.status < 500 && error.status !== 429) ||
      error?.code === "PINCODE_NOT_SERVICEABLE" ||
      error?.name === "ZodError";

    if (isDefinitive4xx) {
      await prisma.operationalAction.update({
        where: { id: initialRecord.id },
        data: {
          status: "FAILED",
          lastError: error?.message ?? "Validation or client error",
        },
      });
      await appendTimelineEvent({
        shipmentId,
        eventType: "TMS_WRITEBACK_FAILED",
        metadata: {
          actionId: initialRecord.id,
          actionType: action.type,
          code: error?.code ?? error?.status ?? "FAILED",
        },
        prisma,
      });
      return {
        status: "FAILED",
        actionId: initialRecord.id,
        idempotencyKey,
        error: error?.message ?? "Action rejected",
        code: error?.code ?? error?.status ?? "FAILED",
      };
    }

    // Ambiguous write / timeout / 5xx -> ALWAYS reconcile against GET /v1/shipments/{awb}
    const reconciliation = await reconcileAction({
      tmsClient,
      awb,
      action,
      verifyFn,
    });

    if (reconciliation.status === "APPLIED") {
      await prisma.operationalAction.update({
        where: { id: initialRecord.id },
        data: {
          status: "SUCCEEDED",
          lastError: null,
          responseSummary: { ok: true, reconciled: true },
          completedAt: new Date(),
        },
      });

      await appendTimelineEvent({
        shipmentId,
        eventType: "TMS_WRITEBACK_RECONCILED",
        metadata: { actionId: initialRecord.id, actionType: action.type },
        prisma,
      });

      return {
        status: "SUCCEEDED",
        actionId: initialRecord.id,
        idempotencyKey,
        reconciled: true,
      };
    }

    if (reconciliation.status === "NOT_APPLIED") {
      // Authoritative state confirms write did NOT land -> mark PENDING for safe retry with same key.
      await prisma.operationalAction.update({
        where: { id: initialRecord.id },
        data: {
          status: "PENDING",
          lastError: error?.message ?? "Original action not applied",
        },
      });

      // Bounded single immediate retry with the EXACT same idempotencyKey
      if (initialRecord.retryCount < 1) {
        return executeAction({
          tmsClient,
          shipmentId,
          awb,
          conversationId,
          outcomeId,
          action,
          verifyFn,
          prisma,
          now,
        });
      }
    }

    await prisma.operationalAction.update({
      where: { id: initialRecord.id },
      data: {
        status: "RECONCILIATION_REQUIRED",
        lastError: error?.message ?? "TMS operation outcome is uncertain",
      },
    });

    await appendTimelineEvent({
      shipmentId,
      eventType: "TMS_RECONCILIATION_REQUIRED",
      metadata: { actionId: initialRecord.id, actionType: action.type },
      prisma,
    });

    return {
      status: "RECONCILIATION_REQUIRED",
      actionId: initialRecord.id,
      idempotencyKey,
    };
  }
}
