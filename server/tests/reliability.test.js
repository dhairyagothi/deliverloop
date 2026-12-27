import { describe, it, expect, vi } from "vitest";
import prisma from "../src/config/database.js";
import { validateReattemptDate, validateReattemptSlot } from "../src/utils/dateRules.js";
import { generateIdempotencyKey } from "../src/utils/operationKey.js";
import { executeAction } from "../src/services/actions/actionExecutor.js";
import { executeAddressUpdate, UnserviceablePincodeError } from "../src/services/actions/addressUpdateAction.js";
import { AmbiguousWriteError } from "../src/services/tms/tmsClient.js";
import { runReminderSweep } from "../src/workers/reminderWorker.js";
import { processCustomerMessage } from "../src/services/agent/agentOrchestrator.js";

describe("IST Date Rules", () => {
  const thursday = new Date("2026-12-24T06:00:00.000Z");

  it("allows Thu/Fri/Sat within 0..3 days IST and rejects Sunday, yesterday, and +4 days", () => {
    expect(validateReattemptDate("2026-12-24", thursday)).toBe(true);
    expect(validateReattemptDate("2026-12-25", thursday)).toBe(true);
    expect(validateReattemptDate("2026-12-26", thursday)).toBe(true);
    expect(() => validateReattemptDate("2026-12-27", thursday)).toThrow(/Sunday/);
    expect(() => validateReattemptDate("2026-12-23", thursday)).toThrow(/between/);
    expect(() => validateReattemptDate("2026-12-28", thursday)).toThrow(/between/);
  });

  it("validates allowed slots", () => {
    expect(validateReattemptSlot("morning")).toBe(true);
    expect(validateReattemptSlot("afternoon")).toBe(true);
    expect(validateReattemptSlot("evening")).toBe(true);
    expect(() => validateReattemptSlot("midnight")).toThrow(/Invalid delivery slot/);
  });
});

describe("Idempotency & Lost-Response Reconciliation", () => {
  it("generates deterministic idempotency keys per logical outcome", () => {
    const k1 = generateIdempotencyKey({
      shipmentId: "s1",
      actionType: "RESCHEDULE_DELIVERY",
      outcomeId: "o1",
    });
    const k2 = generateIdempotencyKey({
      shipmentId: "s1",
      actionType: "RESCHEDULE_DELIVERY",
      outcomeId: "o1",
    });
    const k3 = generateIdempotencyKey({
      shipmentId: "s1",
      actionType: "RESCHEDULE_DELIVERY",
      outcomeId: "o2",
    });
    expect(k1).toBe(k2);
    expect(k1).not.toBe(k3);
    expect(k1.startsWith("dl_")).toBe(true);
  });

  it("reconciles lost write response without creating a duplicate reschedule", async () => {
    const thursday = new Date("2026-12-24T06:00:00.000Z");
    await prisma.shipment.deleteMany({ where: { awb: "DLV_LOST_RESP" } });
    const shipment = await prisma.shipment.create({
      data: {
        awb: "DLV_LOST_RESP",
        brand: "Wakefit",
        shipmentStatus: "NDR",
        latestNdrReason: "CUSTOMER_NOT_REACHABLE",
        paymentMode: "COD",
      },
    });

    const mockTms = {
      post: vi.fn().mockRejectedValueOnce(new AmbiguousWriteError("response lost")),
      get: vi.fn().mockResolvedValueOnce({
        awb: "DLV_LOST_RESP",
        status: "REATTEMPT_SCHEDULED",
        next_attempt: { date: "2026-12-25", slot: "evening" },
        timeline: [
          {
            at: "2026-12-24T08:00:00Z",
            event: "REATTEMPT_SCHEDULED",
            detail: "2026-12-25 evening",
          },
        ],
      }),
    };

    const action = {
      type: "RESCHEDULE_DELIVERY",
      payload: {
        date: "2026-12-25",
        slot: "evening",
        note: "Customer requested evening delivery.",
      },
    };

    const res = await executeAction({
      tmsClient: mockTms,
      shipmentId: shipment.id,
      awb: shipment.awb,
      outcomeId: "outcome_lost_1",
      action,
      prisma,
      now: thursday,
    });

    expect(res.status).toBe("SUCCEEDED");
    expect(res.reconciled).toBe(true);
    expect(mockTms.post).toHaveBeenCalledTimes(1);
    expect(mockTms.get).toHaveBeenCalledTimes(1);

    // Calling again with same outcomeId reuses the SUCCEEDED action with zero TMS calls.
    const res2 = await executeAction({
      tmsClient: mockTms,
      shipmentId: shipment.id,
      awb: shipment.awb,
      outcomeId: "outcome_lost_1",
      action,
      prisma,
    });
    expect(res2.status).toBe("SUCCEEDED");
    expect(res2.reused).toBe(true);
    expect(mockTms.post).toHaveBeenCalledTimes(1);

    const timeline = await prisma.timelineEvent.findMany({
      where: { shipmentId: shipment.id },
      orderBy: { createdAt: "asc" },
    });
    expect(timeline.some((e) => e.eventType === "TMS_WRITEBACK_RECONCILED")).toBe(true);

    await prisma.shipment.delete({ where: { id: shipment.id } });
  });

  it("rejects unserviceable pincode before calling TMS address write", async () => {
    const mockTms = {
      get: vi.fn().mockResolvedValueOnce({ pincode: "999999", valid: true, serviceable: false }),
      post: vi.fn(),
    };

    await expect(
      executeAddressUpdate(
        mockTms,
        "DLV_ADDR_1",
        { line1: "Flat 10, MG Road", landmark: "SBI ATM", city: "Mumbai", pincode: "999999" },
        "dl_test_addr"
      )
    ).rejects.toBeInstanceOf(UnserviceablePincodeError);

    expect(mockTms.post).not.toHaveBeenCalled();
  });
});

describe("One-Reminder Worker", () => {
  it("sends at most one reminder per unanswered conversation", async () => {
    await prisma.shipment.deleteMany({ where: { awb: "DLV_REM_1" } });
    const shipment = await prisma.shipment.create({
      data: {
        awb: "DLV_REM_1",
        brand: "Plum",
        shipmentStatus: "NDR",
        latestNdrReason: "CUSTOMER_NOT_REACHABLE",
        paymentMode: "COD",
      },
    });

    const conv = await prisma.conversation.create({
      data: {
        shipmentId: shipment.id,
        status: "WAITING_FOR_CUSTOMER",
        language: "HINGLISH",
        controlMode: "AI",
        reminderCount: 0,
        reminderDueAt: new Date(Date.now() - 60_000),
      },
    });

    const sweep1 = await runReminderSweep({ prisma });
    expect(sweep1.sent).toBeGreaterThanOrEqual(1);

    const sweep2 = await runReminderSweep({ prisma });
    const after = await prisma.conversation.findUnique({ where: { id: conv.id } });
    expect(after.reminderCount).toBe(1);
    expect(after.reminderSentAt).not.toBeNull();
    expect(sweep2.sent).toBe(0);

    await prisma.shipment.delete({ where: { id: shipment.id } });
  });
});

describe("End-to-End Orchestrator Write-Back", () => {
  it("completes Hinglish reschedule -> confirmation -> TMS write -> RESOLVED + timeline", async () => {
    await prisma.shipment.deleteMany({ where: { awb: "DLV_E2E_D3" } });
    const shipment = await prisma.shipment.create({
      data: {
        awb: "DLV_E2E_D3",
        brand: "boAt",
        shipmentStatus: "NDR",
        latestNdrReason: "CUSTOMER_NOT_REACHABLE",
        paymentMode: "COD",
      },
    });

    const conv = await prisma.conversation.create({
      data: {
        shipmentId: shipment.id,
        status: "ACTIVE",
        language: "ENGLISH",
        controlMode: "AI",
      },
    });

    const mockTms = {
      post: vi.fn().mockResolvedValueOnce({ status: "REATTEMPT_SCHEDULED" }),
      get: vi.fn(),
    };

    const t1 = await processCustomerMessage(conv.id, "Kal evening mein delivery kar dena.", {
      prisma,
      now: new Date("2026-12-24T06:00:00.000Z"),
      tmsClientOverride: mockTms,
    });
    expect(t1.status).toBe("WAITING_FOR_CUSTOMER");
    expect(mockTms.post).not.toHaveBeenCalled(); // Waits for confirmation!

    const t2 = await processCustomerMessage(conv.id, "Haan sahi hai", {
      prisma,
      now: new Date("2026-12-24T06:00:00.000Z"),
      tmsClientOverride: mockTms,
    });
    expect(t2.status).toBe("RESOLVED");
    expect(mockTms.post).toHaveBeenCalledTimes(1);
    expect(t2.messages[0].text).toContain("reschedule ho gayi hai");

    const events = await prisma.timelineEvent.findMany({ where: { shipmentId: shipment.id } });
    const eventTypes = events.map((e) => e.eventType);
    expect(eventTypes).toContain("TMS_WRITEBACK_STARTED");
    expect(eventTypes).toContain("TMS_WRITEBACK_CONFIRMED");
    expect(eventTypes).toContain("CONVERSATION_RESOLVED");

    await prisma.shipment.delete({ where: { id: shipment.id } });
  });
});
