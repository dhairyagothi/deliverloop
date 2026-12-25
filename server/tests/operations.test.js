import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import prisma from "../src/config/database.js";
import { isActionAllowed } from "../src/services/security/actionPolicy.js";

describe("Analytics & System Health APIs", () => {
  it("returns real DB aggregates and health checks", async () => {
    const [ov, bd, tr, act, hl] = await Promise.all([
      request(app).get("/api/analytics/overview"),
      request(app).get("/api/analytics/ndr-breakdown"),
      request(app).get("/api/analytics/recovery-trends"),
      request(app).get("/api/analytics/recent-activity"),
      request(app).get("/api/analytics/system-health"),
    ]);

    expect(ov.status).toBe(200);
    expect(typeof ov.body.totalNdrs).toBe("number");
    expect(typeof ov.body.confirmedRescues).toBe("number");

    expect(bd.status).toBe(200);
    expect(Array.isArray(bd.body.data)).toBe(true);

    expect(tr.status).toBe(200);
    expect(Array.isArray(tr.body.data)).toBe(true);

    expect(act.status).toBe(200);
    expect(Array.isArray(act.body.data)).toBe(true);

    expect(hl.status).toBe(200);
    expect(hl.body.database.status).toBe("healthy");
  });
});

describe("Human Takeover & Operator Messages", () => {
  it("pauses AI during takeover, stores OPERATOR messages, and releases safely", async () => {
    await prisma.shipment.deleteMany({ where: { awb: "DLV_OPS_TAKEOVER" } });
    const shipment = await prisma.shipment.create({
      data: {
        awb: "DLV_OPS_TAKEOVER",
        brand: "Wakefit",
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

    // Take over
    const take = await request(app)
      .post(`/api/conversations/${conv.id}/takeover`)
      .send({ reason: "Customer escalated" });
    expect(take.status).toBe(200);
    expect(take.body.controlMode).toBe("HUMAN");

    // Duplicate takeover rejected
    const take2 = await request(app)
      .post(`/api/conversations/${conv.id}/takeover`)
      .send({ reason: "Second op" });
    expect(take2.status).toBe(409);

    // Customer message during human takeover produces NO AI reply
    const custMsg = await request(app)
      .post(`/api/conversations/${conv.id}/messages`)
      .send({ text: "Hello?" });
    expect(custMsg.status).toBe(200);
    expect(custMsg.body.messages).toEqual([]);
    expect(custMsg.body.controlMode).toBe("HUMAN");

    // Operator sends manual message
    const opMsg = await request(app)
      .post(`/api/conversations/${conv.id}/operator-messages`)
      .send({ text: "Hi, I'm Fatima from Dellivery ops." });
    expect(opMsg.status).toBe(201);
    expect(opMsg.body.message.sender).toBe("OPERATOR");

    // Release back to AI
    const rel = await request(app).post(`/api/conversations/${conv.id}/release`);
    expect(rel.status).toBe(200);
    expect(rel.body.controlMode).toBe("AI");

    await prisma.shipment.delete({ where: { id: shipment.id } });
  });

  it("refuses takeover or operator message on OPTED_OUT conversation", async () => {
    await prisma.shipment.deleteMany({ where: { awb: "DLV_OPS_STOP" } });
    const shipment = await prisma.shipment.create({
      data: {
        awb: "DLV_OPS_STOP",
        brand: "Plum",
        shipmentStatus: "NDR",
        latestNdrReason: "CUSTOMER_NOT_REACHABLE",
        optedOut: true,
      },
    });
    const conv = await prisma.conversation.create({
      data: {
        shipmentId: shipment.id,
        status: "OPTED_OUT",
        controlMode: "AI",
      },
    });

    const take = await request(app).post(`/api/conversations/${conv.id}/takeover`).send({});
    expect(take.status).toBe(409);

    const op = await request(app)
      .post(`/api/conversations/${conv.id}/operator-messages`)
      .send({ text: "Hi" });
    expect(op.status).toBe(409);

    await prisma.shipment.delete({ where: { id: shipment.id } });
  });
});

describe("Action Policy", () => {
  it("blocks non-OPT_OUT actions on DELIVERED or RTO shipments", () => {
    expect(isActionAllowed("CUSTOMER_NOT_REACHABLE", "RESCHEDULE_DELIVERY", "NDR")).toBe(true);
    expect(isActionAllowed("CUSTOMER_NOT_REACHABLE", "RESCHEDULE_DELIVERY", "DELIVERED")).toBe(false);
    expect(isActionAllowed("CUSTOMER_NOT_REACHABLE", "RESCHEDULE_DELIVERY", "RTO")).toBe(false);
    expect(isActionAllowed("CUSTOMER_NOT_REACHABLE", "OPT_OUT", "DELIVERED")).toBe(true);
  });
});
