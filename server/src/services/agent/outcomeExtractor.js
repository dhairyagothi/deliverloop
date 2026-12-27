import { AgentResultSchema } from "./agentSchemas.js";
import { detectLanguage } from "./languageDetector.js";
import { classifyIntentDeterministically, isConfirmationMessage } from "./intentClassifier.js";
import { buildAgentPrompt } from "./promptBuilder.js";
import {
  TEMPLATES,
  formatConfirmPrompt,
  formatPendingActionText,
  getSafeFallback,
} from "./responseGenerator.js";
import { maskPii, extractAddressLocally } from "../security/piiMasker.js";
import { extractDayOffset, extractSlot, resolveReattemptDateFromOffset } from "../../utils/dateParser.js";
import { generateStructuredResponse } from "../ai/llmProvider.js";
import { normalizeReasonCode } from "../conversation/reasonWorkflow.js";

/**
 * Deterministic multilingual extraction + validation.
 * Works completely offline and serves as both the safety guardrail and fallback.
 * Raw address fields are ALWAYS extracted locally and never sent to an external LLM.
 */
export function extractOutcomeDeterministically(
  message,
  context = {},
  now = new Date(),
  structuredAddress = null
) {
  const language = detectLanguage(message, context.language || "ENGLISH");
  const intent = classifyIntentDeterministically(message, context);
  const prev = context.pendingData || {};
  const localAddr = {
    ...extractAddressLocally(message),
    ...(structuredAddress ?? {}),
  };

  const entities = {
    preferredDate: prev.preferredDate ?? null,
    dayOffset: prev.dayOffset ?? null,
    preferredSlot: prev.preferredSlot ?? null,
    addressProvided: Boolean(prev.line1 || localAddr.line1),
    pincode: localAddr.pincode ?? prev.pincode ?? null,
    landmarkProvided: Boolean(prev.landmark || localAddr.landmark),
    confirmed: false,
    invalidPincode: localAddr.invalidPincode,
    adjustedFromSunday: Boolean(prev.adjustedFromSunday),
  };

  // Extra local fields retained internally (not sent to LLM)
  const internalAddress = {
    line1: localAddr.line1 ?? prev.line1 ?? null,
    landmark: localAddr.landmark ?? prev.landmark ?? null,
    pincode: localAddr.pincode ?? prev.pincode ?? null,
    city: localAddr.city ?? prev.city ?? null,
    rawPincodeCandidate: localAddr.rawPincodeCandidate ?? null,
  };

  if (intent === "OPT_OUT") {
    return {
      result: AgentResultSchema.parse({
        language,
        intent: "OPT_OUT",
        customerMessageSummary: "Customer requested opt-out (STOP).",
        entities,
        missingFields: [],
        requiresAction: true,
        requiresHuman: false,
        responseText: TEMPLATES.OPT_OUT[language] || TEMPLATES.OPT_OUT.ENGLISH,
      }),
      internalAddress,
      status: "PENDING_ACTION",
    };
  }

  if (
    intent === "UNKNOWN" &&
    isConfirmationMessage(message) &&
    normalizeReasonCode(context.ndrReason) === "CUSTOMER_REFUSED" &&
    !context.pendingIntent
  ) {
    return {
      result: AgentResultSchema.parse({
        language,
        intent: "UNKNOWN",
        customerMessageSummary: "Customer's preferred refusal outcome is unclear.",
        entities,
        missingFields: [],
        requiresAction: false,
        requiresHuman: false,
        responseText: "Please choose whether you still want the order or want it returned.",
      }),
      internalAddress,
      status: "COLLECTING",
    };
  }

  if (intent === "ABUSIVE") {
    return {
      result: AgentResultSchema.parse({
        language,
        intent: "ABUSIVE",
        customerMessageSummary: "Customer sent an abusive message; closed politely.",
        entities,
        missingFields: [],
        requiresAction: false,
        requiresHuman: false,
        responseText: TEMPLATES.ABUSIVE_CLOSE[language] || TEMPLATES.ABUSIVE_CLOSE.ENGLISH,
      }),
      internalAddress,
      status: "CLOSED",
    };
  }

  if (intent === "NO_PROMISE") {
    return {
      result: AgentResultSchema.parse({
        language,
        intent: "NO_PROMISE",
        customerMessageSummary: "Customer requested a discount/refund/free delivery.",
        entities,
        missingFields: [],
        requiresAction: false,
        requiresHuman: false,
        responseText: TEMPLATES.NO_PROMISE[language] || TEMPLATES.NO_PROMISE.ENGLISH,
      }),
      internalAddress,
      status: "COLLECTING",
    };
  }

  if (intent === "UNRELATED") {
    return {
      result: AgentResultSchema.parse({
        language,
        intent: "UNRELATED",
        customerMessageSummary: "Off-topic message; redirected back to delivery.",
        entities,
        missingFields: [],
        requiresAction: false,
        requiresHuman: false,
        responseText: TEMPLATES.REDIRECT[language] || TEMPLATES.REDIRECT.ENGLISH,
      }),
      internalAddress,
      status: "COLLECTING",
    };
  }

  if (intent === "CONFIRMATION" && context.pendingIntent) {
    entities.confirmed = true;
    const resolvedIntent = context.pendingIntent;
    return {
      result: AgentResultSchema.parse({
        language,
        intent: resolvedIntent,
        customerMessageSummary: `Customer confirmed ${resolvedIntent}.`,
        entities,
        missingFields: [],
        requiresAction: true,
        requiresHuman: false,
        responseText: formatPendingActionText(resolvedIntent, language, {
          date: entities.preferredDate,
          slot: entities.preferredSlot,
          pincode: entities.pincode,
        }),
      }),
      internalAddress,
      status: "PENDING_ACTION",
    };
  }

  if (intent === "ADDRESS_UPDATE") {
    if (localAddr.invalidPincode && !localAddr.pincode) {
      return {
        result: AgentResultSchema.parse({
          language,
          intent: "ADDRESS_UPDATE",
          customerMessageSummary: "Customer provided an invalid pincode format.",
          entities: { ...entities, pincode: null, invalidPincode: true },
          missingFields: ["pincode"],
          requiresAction: false,
          requiresHuman: false,
          responseText: TEMPLATES.INVALID_PINCODE[language] || TEMPLATES.INVALID_PINCODE.ENGLISH,
        }),
        internalAddress: { ...internalAddress, pincode: null },
        status: "COLLECTING",
      };
    }

    const missing = [];
    if (!internalAddress.line1) missing.push("line1");
    if (!internalAddress.landmark) missing.push("landmark");
    if (!internalAddress.pincode) missing.push("pincode");

    if (missing.length > 0) {
      return {
        result: AgentResultSchema.parse({
          language,
          intent: "ADDRESS_UPDATE",
          customerMessageSummary: `Address update missing: ${missing.join(", ")}.`,
          entities,
          missingFields: missing,
          requiresAction: false,
          requiresHuman: false,
          responseText:
            TEMPLATES.ASK_ADDRESS_MISSING[language] || TEMPLATES.ASK_ADDRESS_MISSING.ENGLISH,
        }),
        internalAddress,
        status: "COLLECTING",
      };
    }

    return {
      result: AgentResultSchema.parse({
        language,
        intent: "ADDRESS_UPDATE",
        customerMessageSummary: "Complete address collected; awaiting customer confirmation.",
        entities: {
          ...entities,
          addressProvided: true,
          landmarkProvided: true,
          pincode: internalAddress.pincode,
        },
        missingFields: [],
        requiresAction: false,
        requiresHuman: false,
        responseText: formatConfirmPrompt("ADDRESS_UPDATE", language, internalAddress),
      }),
      internalAddress,
      status: "AWAITING_CONFIRMATION",
    };
  }

  if (intent === "RESCHEDULE_DELIVERY") {
    const parsedOffset = extractDayOffset(message);
    const parsedSlot = extractSlot(message);

    if (parsedOffset !== null) {
      const resolved = resolveReattemptDateFromOffset(parsedOffset, now);
      entities.dayOffset = resolved.dayOffset;
      entities.preferredDate = resolved.date;
      entities.adjustedFromSunday = resolved.adjustedFromSunday;
    }
    if (parsedSlot !== null) {
      entities.preferredSlot = parsedSlot;
    }

    const missing = [];
    if (!entities.preferredDate) missing.push("preferredDate");
    if (!entities.preferredSlot) missing.push("preferredSlot");

    if (missing.length > 0) {
      let promptText = TEMPLATES.ASK_REATTEMPT_BOTH[language] || TEMPLATES.ASK_REATTEMPT_BOTH.ENGLISH;
      if (entities.preferredDate && !entities.preferredSlot) {
        promptText = TEMPLATES.ASK_REATTEMPT_SLOT[language] || TEMPLATES.ASK_REATTEMPT_SLOT.ENGLISH;
      } else if (!entities.preferredDate && entities.preferredSlot) {
        promptText = TEMPLATES.ASK_REATTEMPT_DATE[language] || TEMPLATES.ASK_REATTEMPT_DATE.ENGLISH;
      }
      return {
        result: AgentResultSchema.parse({
          language,
          intent: "RESCHEDULE_DELIVERY",
          customerMessageSummary: `Reschedule missing: ${missing.join(", ")}.`,
          entities,
          missingFields: missing,
          requiresAction: false,
          requiresHuman: false,
          responseText: promptText,
        }),
        internalAddress,
        status: "COLLECTING",
      };
    }

    return {
      result: AgentResultSchema.parse({
        language,
        intent: "RESCHEDULE_DELIVERY",
        customerMessageSummary: `Reschedule slot collected (${entities.preferredDate}, ${entities.preferredSlot}); awaiting confirmation.`,
        entities,
        missingFields: [],
        requiresAction: false,
        requiresHuman: false,
        responseText: formatConfirmPrompt("RESCHEDULE_DELIVERY", language, {
          date: entities.preferredDate,
          slot: entities.preferredSlot,
          adjustedFromSunday: entities.adjustedFromSunday,
        }),
      }),
      internalAddress,
      status: "AWAITING_CONFIRMATION",
    };
  }

  if (intent === "SWITCH_TO_PREPAID") {
    return {
      result: AgentResultSchema.parse({
        language,
        intent: "SWITCH_TO_PREPAID",
        customerMessageSummary: "Customer requested switch to prepaid online payment.",
        entities,
        missingFields: [],
        requiresAction: false,
        requiresHuman: false,
        responseText: formatConfirmPrompt("SWITCH_TO_PREPAID", language),
      }),
      internalAddress,
      status: "AWAITING_CONFIRMATION",
    };
  }

  if (intent === "CUSTOMER_REFUSAL" || intent === "NOT_ORDERED") {
    return {
      result: AgentResultSchema.parse({
        language,
        intent,
        customerMessageSummary:
          intent === "NOT_ORDERED"
            ? "Customer says they did not order this shipment."
            : "Customer refused delivery.",
        entities,
        missingFields: [],
        requiresAction: false,
        requiresHuman: false,
        responseText: formatConfirmPrompt(intent, language),
      }),
      internalAddress,
      status: "AWAITING_CONFIRMATION",
    };
  }

  return {
    result: AgentResultSchema.parse({
      language,
      intent: "UNKNOWN",
      customerMessageSummary: "Could not determine clear customer intent.",
      entities,
      missingFields: [],
      requiresAction: false,
      requiresHuman: false,
      responseText: getSafeFallback(language),
    }),
    internalAddress,
    status: "COLLECTING",
  };
}

/**
 * Full hybrid extraction:
 * 1. Masks PII before any external LLM request.
 * 2. Runs local deterministic extraction (including local address extraction).
 * 3. If GEMINI_API_KEY is set and intent is UNKNOWN, consults the LLM for natural language understanding.
 */
export async function extractOutcome(
  message,
  context = {},
  now = new Date(),
  structuredAddress = null
) {
  const deterministic = extractOutcomeDeterministically(message, context, now, structuredAddress);

  if (
    isConfirmationMessage(message) &&
    normalizeReasonCode(context.ndrReason) === "CUSTOMER_REFUSED" &&
    !context.pendingIntent
  ) {
    return deterministic;
  }

  if (deterministic.result.intent === "UNKNOWN") {
    const safeMessage = maskPii(message);
    const systemPrompt = buildAgentPrompt(context);
    const llmResult = await generateStructuredResponse({
      systemPrompt,
      userMessage: safeMessage,
      responseSchema: AgentResultSchema,
    });
    if (llmResult) {
      return {
        result: llmResult,
        internalAddress: deterministic.internalAddress,
        status: llmResult.requiresAction ? "PENDING_ACTION" : "COLLECTING",
      };
    }
  }

  return deterministic;
}
