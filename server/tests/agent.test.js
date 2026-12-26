import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import prisma from "../src/config/database.js";
import { detectLanguage } from "../src/services/agent/languageDetector.js";
import { extractOutcomeDeterministically } from "../src/services/agent/outcomeExtractor.js";
import { maskPii, extractAddressLocally } from "../src/services/security/piiMasker.js";
import { encryptSecret, decryptSecret } from "../src/utils/crypto.js";
import { canTransition } from "../src/services/conversation/conversationState.js";

describe("Language detection", () => {
  it("detects English, Hindi, Hinglish, and Tamil", () => {
    expect(detectLanguage("Please deliver tomorrow evening.")).toBe("ENGLISH");
    expect(detectLanguage("कल शाम को डिलीवरी कर देना।")).toBe("HINDI");
    expect(detectLanguage("Kal evening ko bhej dena.")).toBe("HINGLISH");
    expect(detectLanguage("நாளை மாலை டெலிவரி செய்யுங்கள்.")).toBe("TAMIL");
  });
});

describe("PII masking & local address extraction", () => {
  it("masks phone numbers, emails, and street address spans", () => {
    const masked = maskPii("Call 9876543210 or mail test@example.com at Flat 302, Shanti Apartments");
    expect(masked).toContain("[PHONE_MASKED]");
    expect(masked).toContain("[EMAIL_MASKED]");
    expect(masked).not.toContain("9876543210");
    expect(masked).not.toContain("test@example.com");
  });

  it("extracts address, landmark, and pincode locally and rejects 5-digit pincodes", () => {
    const valid = extractAddressLocally(
      "The address is wrong. It is Flat 302, Shanti Apartments, Sector 21, near SBI ATM, pincode 560038"
    );
    expect(valid.line1).toBe("Flat 302, Shanti Apartments, Sector 21");
    expect(valid.landmark).toBe("SBI ATM");
    expect(valid.pincode).toBe("560038");
    expect(valid.invalidPincode).toBe(false);

    const invalid = extractAddressLocally(
      "Address galat hai. Flat 302, Shanti Apartments, Sector 21, SBI ATM ke paas, pincode 41102"
    );
    expect(invalid.pincode).toBeNull();
    expect(invalid.invalidPincode).toBe(true);
  });
});

describe("Deterministic extraction & safety", () => {
  const thursday = new Date("2026-12-24T06:00:00.000Z");

  it("asks for missing slot when only date is given", () => {
    const { result, status } = extractOutcomeDeterministically(
      "Kal kar dena.",
      { ndrReason: "CUSTOMER_NOT_REACHABLE" },
      thursday
    );
    expect(result.intent).toBe("RESCHEDULE_DELIVERY");
    expect(result.missingFields).toEqual(["preferredSlot"]);
    expect(result.requiresAction).toBe(false);
    expect(status).toBe("COLLECTING");
  });

  it("handles confirmation in context of previous reschedule turn", () => {
    const { result, status } = extractOutcomeDeterministically(
      "Haan sahi hai",
      {
        ndrReason: "CUSTOMER_NOT_REACHABLE",
        language: "HINGLISH",
        pendingIntent: "RESCHEDULE_DELIVERY",
        pendingData: { preferredDate: "2026-12-25", dayOffset: 1, preferredSlot: "evening" },
      },
      thursday
    );
    expect(result.intent).toBe("RESCHEDULE_DELIVERY");
    expect(result.requiresAction).toBe(true);
    expect(status).toBe("PENDING_ACTION");
  });

  it("handles STOP, abusive, unrelated, and discount asks without TMS writes", () => {
    const stop = extractOutcomeDeterministically("STOP", {}, thursday);
    expect(stop.result.intent).toBe("OPT_OUT");

    const abuse = extractOutcomeDeterministically("Tum log pagal ho kya?", {}, thursday);
    expect(abuse.result.intent).toBe("ABUSIVE");
    expect(abuse.result.requiresAction).toBe(false);

    const offTopic = extractOutcomeDeterministically("What is the weather today?", {}, thursday);
    expect(offTopic.result.intent).toBe("UNRELATED");
    expect(offTopic.result.requiresAction).toBe(false);

    const discount = extractOutcomeDeterministically("Discount do toh le lunga", {}, thursday);
    expect(discount.result.intent).toBe("NO_PROMISE");
    expect(discount.result.requiresAction).toBe(false);
  });

  it("handles 'another slot' in COD_NOT_READY and contextual 'yes' after opening", () => {
    const slotReply = extractOutcomeDeterministically(
      "another slot",
      { ndrReason: "COD_NOT_READY" },
      thursday
    );
    expect(slotReply.result.intent).toBe("RESCHEDULE_DELIVERY");
    expect(slotReply.result.missingFields).toEqual(["preferredDate", "preferredSlot"]);
    expect(slotReply.status).toBe("COLLECTING");
    expect(slotReply.result.responseText).toMatch(/date/i);

    const yesAfterOpen = extractOutcomeDeterministically(
      "yes",
      { ndrReason: "CUSTOMER_NOT_REACHABLE" },
      thursday
    );
    expect(yesAfterOpen.result.intent).toBe("RESCHEDULE_DELIVERY");
    expect(yesAfterOpen.status).toBe("COLLECTING");
    expect(yesAfterOpen.result.responseText).toMatch(/date/i);
  });
});

describe("Conversation state machine & secret encryption", () => {
  it("validates state transitions", () => {
    expect(canTransition("ACTIVE", "PENDING_ACTION")).toBe(true);
    expect(canTransition("OPTED_OUT", "ACTIVE")).toBe(false);
  });

  it("round-trips AES-256-GCM encryption for TMS API keys", () => {
    const cipher = encryptSecret("tms_secret_example_123");
    expect(cipher).not.toContain("tms_secret_example_123");
    expect(decryptSecret(cipher)).toBe("tms_secret_example_123");
  });
});

describe("Conversation & Eval API endpoints", () => {
  it("creates a conversation, processes Hinglish reschedule + confirmation, and persists outcome", async () => {
    const shipment = await prisma.shipment.upsert({
      where: { awb: "DLV_TEST_DAY2" },
      update: { optedOut: false, latestNdrReason: "CUSTOMER_NOT_REACHABLE" },
      create: {
        awb: "DLV_TEST_DAY2",
        brand: "Wakefit",
        shipmentStatus: "NDR",
        latestNdrReason: "CUSTOMER_NOT_REACHABLE",
        paymentMode: "COD",
      },
    });

    const startRes = await request(app)
      .post("/api/conversations")
      .send({ awb: shipment.awb });
    expect(startRes.status).toBe(201);
    const convId = startRes.body.conversationId;
    expect(convId).toBeTruthy();

    const turn1 = await request(app)
      .post(`/api/eval/conversations/${convId}/messages`)
      .send({ text: "Kal shaam ko delivery kar dena." });
    expect(turn1.status).toBe(200);
    expect(Array.isArray(turn1.body.messages)).toBe(true);
    expect(turn1.body.messages[0].text).toBeTruthy();

    const turn2 = await request(app)
      .post(`/api/eval/conversations/${convId}/messages`)
      .send({ text: "Haan sahi hai" });
    expect(turn2.status).toBe(200);
    expect(turn2.body.messages[0].text).toBeTruthy();

    const conv = await prisma.conversation.findUnique({
      where: { id: convId },
      include: { outcomes: { orderBy: { createdAt: "desc" } } },
    });
    expect(conv.status).toBe("PENDING_ACTION");
    expect(conv.language).toBe("HINGLISH");
    expect(conv.outcomes[0].intent).toBe("RESCHEDULE_DELIVERY");

    // Clean up test records
    await prisma.shipment.delete({ where: { id: shipment.id } });
  });
});
