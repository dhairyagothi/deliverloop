import { describe, it, expect } from "vitest";
import { normalizeNdr } from "../src/services/ingestion/ndrNormalizer.js";
import { ingestRawNdrBatch } from "../src/services/ingestion/ndrIngestionService.js";
import prisma from "../src/config/database.js";

const sampleRaw = {
  ndr_id: "NDRTEST0001",
  awb: "DLVTEST1001",
  brand: "Wakefit",
  reason_code: "CUSTOMER_NOT_REACHABLE",
  courier_remark: "Phone switched off",
  attempt_no: 2,
  attempted_at: "2026-12-21T00:01:37.602Z",
  payment_mode: "COD",
  cod_amount: 399,
  customer: {
    name: "Test User",
    phone: "9876543210",
    preferred_language: "hi",
  },
  address: {
    line1: "123 Secret Street",
    city: "Mumbai",
    pincode: "400013",
  },
  items: [{ sku: "SKU1", name: "Kurta", qty: 1 }],
};

describe("normalizeNdr", () => {
  it("maps TMS fields and strips phone/line1 PII from safePayload", () => {
    const normalized = normalizeNdr(sampleRaw);
    expect(normalized.awb).toBe("DLVTEST1001");
    expect(normalized.reason).toBe("CUSTOMER_NOT_REACHABLE");
    expect(normalized.sourceEventKey).toBe("NDRTEST0001");
    expect(normalized.safePayload.phone).toBeUndefined();
    expect(normalized.safePayload.line1).toBeUndefined();
    expect(JSON.stringify(normalized.safePayload)).not.toContain("9876543210");
    expect(JSON.stringify(normalized.safePayload)).not.toContain("Secret Street");
  });

  it("rejects records missing awb or reason_code", () => {
    expect(() => normalizeNdr({ reason_code: "ADDRESS_ISSUE" })).toThrow(/awb/);
    expect(() => normalizeNdr({ awb: "DLV1" })).toThrow(/reason_code/);
  });

  it("generates a deterministic sourceEventKey when ndr_id is missing", () => {
    const withoutId = { ...sampleRaw };
    delete withoutId.ndr_id;
    const first = normalizeNdr(withoutId);
    const second = normalizeNdr(withoutId);
    expect(first.sourceEventKey).toBe(second.sourceEventKey);
  });
});

describe("ingestRawNdrBatch deduplication", () => {
  it("stores one shipment and one unique NDR event when ingested twice", async () => {
    await prisma.ndrEvent.deleteMany({ where: { ndrId: "NDRTEST0001" } });
    await prisma.shipment.deleteMany({ where: { awb: "DLVTEST1001" } });

    const first = await ingestRawNdrBatch([sampleRaw], prisma);
    expect(first).toEqual({ received: 1, saved: 1, skipped: 0 });

    const second = await ingestRawNdrBatch([sampleRaw], prisma);
    expect(second).toEqual({ received: 1, saved: 0, skipped: 1 });

    const shipmentCount = await prisma.shipment.count({ where: { awb: "DLVTEST1001" } });
    const eventCount = await prisma.ndrEvent.count({ where: { ndrId: "NDRTEST0001" } });
    expect(shipmentCount).toBe(1);
    expect(eventCount).toBe(1);

    // Clean up test record
    await prisma.shipment.delete({ where: { awb: "DLVTEST1001" } });
  });
});
