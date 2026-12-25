import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import prisma from "../src/config/database.js";

describe("TMS ndr.created webhook", () => {
  it("ingests a new NDR webhook event and deduplicates retries", async () => {
    await prisma.shipment.deleteMany({ where: { awb: "DLV_WH_TEST" } });

    const payload = {
      event: "ndr.created",
      data: {
        ndr_id: "NDR_WH_001",
        awb: "DLV_WH_TEST",
        brand: "Wakefit",
        reason_code: "CUSTOMER_NOT_REACHABLE",
        attempt_no: 1,
        attempted_at: "2026-12-25T12:00:00Z",
        payment_mode: "COD",
        cod_amount: 499,
        customer: { name: "Test", phone: "9876543210", preferred_language: "hinglish" },
        address: { line1: "12 Secret Lane", city: "Delhi", pincode: "110016" },
      },
    };

    const r1 = await request(app).post("/api/webhooks/tms").send(payload);
    expect(r1.status).toBe(200);
    expect(r1.body.deduplicated).toBe(false);

    const r2 = await request(app).post("/api/webhooks/tms").send(payload);
    expect(r2.status).toBe(200);
    expect(r2.body.deduplicated).toBe(true);

    await prisma.shipment.delete({ where: { awb: "DLV_WH_TEST" } });
  });
});

describe("Twilio WhatsApp webhook (unified orchestrator)", () => {
  it("starts conversation via START <AWB>, replies via same AI engine, and deduplicates MessageSid", async () => {
    await prisma.shipment.deleteMany({ where: { awb: "DLV_WA_100" } });
    await prisma.shipment.create({
      data: {
        awb: "DLV_WA_100",
        brand: "boAt",
        shipmentStatus: "NDR",
        latestNdrReason: "CUSTOMER_NOT_REACHABLE",
        paymentMode: "COD",
        preferredLanguage: "hinglish",
      },
    });

    // 1. START DLV_WA_100
    const startRes = await request(app)
      .post("/api/channels/twilio/whatsapp")
      .type("form")
      .send({
        From: "whatsapp:+919999988888",
        Body: "START DLV_WA_100",
        MessageSid: "SM_START_1",
      });
    expect(startRes.status).toBe(200);
    expect(startRes.text).toContain("<Response><Message>");

    // 2. Follow-up Hinglish message
    const msgRes = await request(app)
      .post("/api/channels/twilio/whatsapp")
      .type("form")
      .send({
        From: "whatsapp:+919999988888",
        Body: "Kal evening mein delivery kar dena.",
        MessageSid: "SM_MSG_1",
      });
    expect(msgRes.status).toBe(200);
    expect(msgRes.text).toContain("Confirm");

    // 3. Duplicate MessageSid retry returns empty TwiML (no duplicate AI reply!)
    const dupRes = await request(app)
      .post("/api/channels/twilio/whatsapp")
      .type("form")
      .send({
        From: "whatsapp:+919999988888",
        Body: "Kal evening mein delivery kar dena.",
        MessageSid: "SM_MSG_1",
      });
    expect(dupRes.status).toBe(200);
    expect(dupRes.text).toBe('<?xml version="1.0" encoding="UTF-8"?><Response></Response>');

    await prisma.shipment.delete({ where: { awb: "DLV_WA_100" } });
  });
});
