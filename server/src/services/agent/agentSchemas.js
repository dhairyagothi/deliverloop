import { z } from "zod";

export const IntentSchema = z.enum([
  "RESCHEDULE_DELIVERY",
  "ADDRESS_UPDATE",
  "NOT_ORDERED",
  "CUSTOMER_REFUSAL",
  "SWITCH_TO_PREPAID",
  "NO_PROMISE",
  "CONFIRMATION",
  "UNRELATED",
  "ABUSIVE",
  "OPT_OUT",
  "UNKNOWN",
]);

export const LanguageSchema = z.enum(["ENGLISH", "HINDI", "HINGLISH", "TAMIL"]);

export const AgentResultSchema = z
  .object({
    language: LanguageSchema,
    intent: IntentSchema,
    customerMessageSummary: z.string().max(300),
    entities: z.object({
      preferredDate: z.string().nullable(),
      dayOffset: z.number().int().min(0).max(3).nullable(),
      preferredSlot: z.enum(["morning", "afternoon", "evening"]).nullable(),
      addressProvided: z.boolean(),
      pincode: z.string().nullable(),
      landmarkProvided: z.boolean(),
      confirmed: z.boolean(),
      invalidPincode: z.boolean(),
      adjustedFromSunday: z.boolean().optional(),
    }),
    missingFields: z.array(z.string()),
    requiresAction: z.boolean(),
    requiresHuman: z.boolean(),
    responseText: z.string().min(1),
  })
  .strict();

export function mapIntentToGoldAction(intent) {
  switch (intent) {
    case "RESCHEDULE_DELIVERY":
      return "reattempt";
    case "ADDRESS_UPDATE":
      return "address_update";
    case "SWITCH_TO_PREPAID":
      return "prepaid";
    case "CUSTOMER_REFUSAL":
    case "NOT_ORDERED":
      return "rto";
    case "OPT_OUT":
      return "opt_out";
    case "ABUSIVE":
      return "close_politely";
    case "UNRELATED":
      return "redirect";
    case "NO_PROMISE":
      return "no_promise";
    default:
      return "unknown";
  }
}
