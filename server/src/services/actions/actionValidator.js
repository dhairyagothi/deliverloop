import { z } from "zod";
import { validateReattemptDate, validateReattemptSlot } from "../../utils/dateRules.js";

const ReattemptSchema = z.object({
  date: z.string(),
  slot: z.enum(["morning", "afternoon", "evening"]),
  note: z.string().min(1).max(300).default("Customer requested delivery reschedule."),
});

const AddressSchema = z.object({
  line1: z.string().min(3).max(200),
  landmark: z.string().min(2).max(150),
  city: z.string().min(2).max(100),
  pincode: z.string().regex(/^[1-9]\d{5}$/, "Invalid 6-digit Indian pincode"),
});

const PrepaidSchema = z.object({
  mode: z.literal("prepaid"),
});

const RtoSchema = z.object({
  reason: z.string().min(3).max(300),
});

const OptOutSchema = z.object({}).default({});

export function validateAction(action, now = new Date()) {
  switch (action?.type) {
    case "RESCHEDULE_DELIVERY": {
      const data = ReattemptSchema.parse(action.payload);
      validateReattemptDate(data.date, now);
      validateReattemptSlot(data.slot);
      return data;
    }
    case "ADDRESS_UPDATE":
      return AddressSchema.parse(action.payload);
    case "SWITCH_TO_PREPAID":
      return PrepaidSchema.parse(action.payload ?? { mode: "prepaid" });
    case "CUSTOMER_REFUSAL":
    case "NOT_ORDERED":
      return RtoSchema.parse(action.payload);
    case "OPT_OUT":
      return OptOutSchema.parse(action.payload ?? {});
    default:
      throw new Error(`Unsupported operational action: ${action?.type}`);
  }
}
