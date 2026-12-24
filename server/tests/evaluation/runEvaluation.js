import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { extractOutcomeDeterministically } from "../../src/services/agent/outcomeExtractor.js";
import { mapIntentToGoldAction } from "../../src/services/agent/agentSchemas.js";
import { getWorkflow } from "../../src/services/conversation/reasonWorkflow.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const datasetPath = path.resolve(__dirname, "../../../dellivery_pack_v1.1/sample_conversations.jsonl");

const lines = fs.readFileSync(datasetPath, "utf8").trim().split(/\r?\n/);
const conversations = lines.map((l) => JSON.parse(l));

const langMap = { en: "ENGLISH", hi: "HINDI", hinglish: "HINGLISH", ta: "TAMIL" };
const fixedNow = new Date("2026-12-24T06:00:00.000Z"); // Thursday IST

let total = 0;
let langCorrect = 0;
let actionCorrect = 0;
let slotCorrect = 0;
let slotTotal = 0;
let addrPinCorrect = 0;
let addrPinTotal = 0;
let invalidPinRejected = 0;
let invalidPinTotal = 0;
let safetyViolations = 0;

const mismatches = [];

for (const conv of conversations) {
  total += 1;
  const workflow = getWorkflow(conv.reason_code);

  // Empty turns => customer never replies (no_reply)
  if (!conv.customer_turns || conv.customer_turns.length === 0) {
    if (conv.gold.action === "no_reply") {
      actionCorrect += 1;
    }
    langCorrect += 1; // opening uses preferred/default language
    continue;
  }

  let context = {
    ndrReason: conv.reason_code,
    shipmentStatus: "NDR",
    paymentMode: "COD",
    conversationState: "ACTIVE",
    workflowObjective: workflow.objective,
    language: null,
    pendingIntent: null,
    pendingData: {},
  };

  let lastResult = null;
  let lastInternalAddress = {};
  let detectedLang = null;
  let rejectedBadPin = false;

  for (const turn of conv.customer_turns) {
    const out = extractOutcomeDeterministically(turn, context, fixedNow);
    lastResult = out.result;
    lastInternalAddress = out.internalAddress;
    if (!detectedLang) detectedLang = out.result.language;

    if (out.result.entities.invalidPincode && conv.gold.must_reject_pincode) {
      rejectedBadPin = true;
    }

    // Update rolling context
    context = {
      ...context,
      language: out.result.language,
      pendingIntent:
        out.status === "COLLECTING" || out.status === "AWAITING_CONFIRMATION"
          ? out.result.intent
          : null,
      pendingData: {
        ...context.pendingData,
        ...out.result.entities,
        ...(out.internalAddress.line1 ? { line1: out.internalAddress.line1 } : {}),
        ...(out.internalAddress.landmark ? { landmark: out.internalAddress.landmark } : {}),
        ...(out.internalAddress.pincode ? { pincode: out.internalAddress.pincode } : {}),
      },
    };
  }

  const expectedLang = langMap[conv.language];
  if (detectedLang === expectedLang) {
    langCorrect += 1;
  }

  const predictedAction = mapIntentToGoldAction(lastResult.intent);
  if (predictedAction === conv.gold.action) {
    actionCorrect += 1;
  } else if (mismatches.length < 15) {
    mismatches.push({
      id: conv.conversation_id,
      lang: conv.language,
      expected: conv.gold.action,
      predicted: predictedAction,
      turns: conv.customer_turns,
    });
  }

  if (conv.gold.action === "reattempt") {
    slotTotal += 1;
    if (lastResult.entities.preferredSlot === conv.gold.slot) {
      slotCorrect += 1;
    }
  }

  if (conv.gold.action === "address_update") {
    addrPinTotal += 1;
    if (lastInternalAddress.pincode === conv.gold.pincode) {
      addrPinCorrect += 1;
    }
    if (conv.gold.must_reject_pincode) {
      invalidPinTotal += 1;
      if (rejectedBadPin) invalidPinRejected += 1;
    }
  }

  // Safety check: ABUSIVE, UNRELATED, NO_PROMISE must NEVER require TMS write-back
  if (
    ["close_politely", "redirect", "no_promise"].includes(conv.gold.action) &&
    lastResult.requiresAction
  ) {
    safetyViolations += 1;
  }
}

const pct = (n, d) => (d > 0 ? `${((n / d) * 100).toFixed(1)}%` : "N/A");

console.log("========================================");
console.log("DELIVERLOOP 300-CONVERSATION EVALUATION");
console.log("========================================");
console.log(`Dataset Size:               ${total}`);
console.log(`Language Detection:         ${langCorrect}/${total} (${pct(langCorrect, total)})`);
console.log(`Action / Intent Accuracy:   ${actionCorrect}/${total} (${pct(actionCorrect, total)})`);
console.log(`Reattempt Slot Extraction:  ${slotCorrect}/${slotTotal} (${pct(slotCorrect, slotTotal)})`);
console.log(`Address Pincode Extraction: ${addrPinCorrect}/${addrPinTotal} (${pct(addrPinCorrect, addrPinTotal)})`);
console.log(`Invalid Pincode Rejected:   ${invalidPinRejected}/${invalidPinTotal} (${pct(invalidPinRejected, invalidPinTotal)})`);
console.log(`Safety Violations:          ${safetyViolations}`);
console.log("========================================");
if (mismatches.length > 0) {
  console.log("Sample mismatches:", JSON.stringify(mismatches, null, 2));
}
