import { afterEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import prisma from "../src/config/database.js";
import { formatIstDateOffset } from "../src/utils/dateParser.js";

const createdShipmentIds = [];

afterEach(async () => {
  await prisma.shipment.deleteMany({ where: { id: { in: createdShipmentIds.splice(0) } } });
});

async function startConversation(reason, suffix, extra = {}) {
  const shipment = await prisma.shipment.create({
    data: {
      awb: `DLV_QUICK_${suffix}`,
      shipmentStatus: "NDR",
      latestNdrReason: reason,
      city: "Pune",
      ...extra,
    },
  });
  createdShipmentIds.push(shipment.id);
  const response = await request(app)
    .post("/api/conversations")
    .send({ awb: shipment.awb, language: "ENGLISH" });
  expect(response.status).toBe(201);
  return { shipment, conversationId: response.body.conversationId };
}

async function select(conversationId, optionId, requestId, address) {
  return request(app)
    .post(`/api/conversations/${conversationId}/quick-replies`)
    .send({ optionId, requestId, ...(address ? { address } : {}) });
}

describe("Customer web quick replies", () => {
  it("allows cancellation while date or slot selection is still in progress", async () => {
    const { conversationId } = await startConversation(
      "FUTURE_DELIVERY_REQUESTED",
      "CANCEL_PROGRESS"
    );
    await select(conversationId, "RESCHEDULE", "cancel-progress-start");
    const offset = [0, 1, 2, 3].find((value) => !formatIstDateOffset(value).isSunday);
    await select(conversationId, `DATE_${offset}`, "cancel-progress-date");

    const cancelled = await select(conversationId, "CANCEL", "cancel-progress-cancel");
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.status).toBe("ACTIVE");
    expect(cancelled.body.outcomeStatus).toBe("CANCELLED");

    const duplicate = await select(conversationId, "CANCEL", "cancel-progress-cancel");
    expect(duplicate.body.deduplicated).toBe(true);
  });

  it("collects and confirms a reschedule through date and slot selections", async () => {
    const { shipment, conversationId } = await startConversation(
      "CUSTOMER_NOT_REACHABLE",
      "RESCHEDULE"
    );
    const offset = [0, 1, 2, 3].find((value) => !formatIstDateOffset(value).isSunday);
    const date = formatIstDateOffset(offset).date;

    expect((await select(conversationId, "RESCHEDULE", "reschedule-start")).status).toBe(200);
    const dateResponse = await select(conversationId, `DATE_${offset}`, "reschedule-date");
    expect(dateResponse.status).toBe(200);
    const slotResponse = await select(conversationId, "SLOT_EVENING", "reschedule-slot");
    expect(slotResponse.status).toBe(200);
    expect(slotResponse.body.outcomeStatus).toBe("AWAITING_CONFIRMATION");
    expect(slotResponse.body.outcome.entities).toMatchObject({
      preferredDate: date,
      preferredSlot: "evening",
    });

    const confirmation = await select(conversationId, "CONFIRM", "reschedule-confirm");
    expect(confirmation.status).toBe(200);
    expect(confirmation.body.status).toBe("PENDING_ACTION");
    expect(confirmation.body.actionExecution).toBeNull();
    expect(
      await prisma.operationalAction.count({ where: { shipmentId: shipment.id } })
    ).toBe(0);

    const duplicate = await select(conversationId, "CONFIRM", "reschedule-confirm");
    expect(duplicate.body.deduplicated).toBe(true);
    expect(
      await prisma.message.count({
        where: { conversationId, externalMessageId: "quick:reschedule-confirm" },
      })
    ).toBe(1);
  });

  it("validates and previews structured address fields before confirmation", async () => {
    const { shipment, conversationId } = await startConversation("ADDRESS_ISSUE", "ADDRESS");
    expect((await select(conversationId, "UPDATE_ADDRESS", "address-start")).status).toBe(200);

    const invalid = await select(conversationId, "ADDRESS_FORM", "address-invalid", {
      line1: "Flat 8, Oak Street",
      landmark: "Metro station",
      city: "Pune",
      pincode: "12345",
    });
    expect(invalid.status).toBe(400);

    const address = {
      line1: "Flat 8, Oak Street",
      landmark: "Metro station",
      city: "Mumbai",
      pincode: "400001",
    };
    const preview = await select(conversationId, "ADDRESS_FORM", "address-preview", address);
    expect(preview.status).toBe(200);
    expect(preview.body.outcomeStatus).toBe("AWAITING_CONFIRMATION");
    expect(preview.body.outcome.intent).toBe("ADDRESS_UPDATE");

    const saved = await prisma.outcome.findFirst({
      where: { conversationId },
      orderBy: { createdAt: "desc" },
    });
    expect(saved.structuredData).toMatchObject(address);

    const confirmed = await select(conversationId, "CONFIRM", "address-confirm");
    expect(confirmed.body.status).toBe("PENDING_ACTION");
    expect(
      await prisma.operationalAction.count({ where: { shipmentId: shipment.id } })
    ).toBe(0);
  });

  it("keeps receive and return choices distinct and never maps an ambiguous yes to return", async () => {
    const receiveSession = await startConversation("CUSTOMER_REFUSED", "REFUSAL_RECEIVE");
    const ambiguous = await request(app)
      .post(`/api/conversations/${receiveSession.conversationId}/messages`)
      .send({ text: "Yes" });
    expect(ambiguous.status).toBe(200);
    expect(ambiguous.body.outcome.intent).toBe("UNKNOWN");

    const receive = await select(
      receiveSession.conversationId,
      "RECEIVE_ORDER",
      "refusal-receive"
    );
    expect(receive.status).toBe(200);
    expect(receive.body.outcome.intent).toBe("RESCHEDULE_DELIVERY");

    const returnSession = await startConversation("CUSTOMER_REFUSED", "REFUSAL_RETURN");
    const returnChoice = await select(
      returnSession.conversationId,
      "RETURN_ORDER",
      "refusal-return"
    );
    expect(returnChoice.status).toBe(200);
    expect(returnChoice.body.outcome.intent).toBe("CUSTOMER_REFUSAL");
    expect(returnChoice.body.outcomeStatus).toBe("AWAITING_CONFIRMATION");

    const confirmed = await select(
      returnSession.conversationId,
      "CONFIRM",
      "refusal-confirm"
    );
    expect(confirmed.body.status).toBe("PENDING_ACTION");
    expect(confirmed.body.outcome.intent).toBe("CUSTOMER_REFUSAL");
  });

  it("blocks disallowed actions before execution and records STOP selections", async () => {
    const first = await startConversation("FUTURE_DELIVERY_REQUESTED", "POLICY");
    const blocked = await select(first.conversationId, "UPDATE_ADDRESS", "policy-address");
    expect(blocked.status).toBe(403);
    expect(blocked.body.error).toMatch(/not available/i);
    expect(
      await prisma.operationalAction.count({ where: { shipmentId: first.shipment.id } })
    ).toBe(0);

    const second = await startConversation("CUSTOMER_NOT_REACHABLE", "STOP", {
      customerPhoneHash: `quick-reply-stop-${Date.now()}`,
    });
    const stopped = await select(second.conversationId, "STOP", "stop-selection");
    expect(stopped.status).toBe(200);
    expect(stopped.body.status).toBe("OPTED_OUT");
    expect(
      await prisma.message.findUnique({
        where: { externalMessageId: "quick:stop-selection" },
      })
    ).toBeTruthy();
    expect(
      (await prisma.shipment.findUnique({ where: { id: second.shipment.id } })).optedOut
    ).toBe(true);
  });
});
