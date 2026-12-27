import { executeReattempt } from "./reattemptAction.js";
import { executeAddressUpdate } from "./addressUpdateAction.js";
import { executePrepaid } from "./prepaidAction.js";
import { executeRto } from "./rtoAction.js";
import { executeOptOut } from "./optOutAction.js";

export async function dispatchTmsAction({ tmsClient, awb, action, idempotencyKey, now = new Date() }) {
  switch (action?.type) {
    case "RESCHEDULE_DELIVERY":
      return executeReattempt(tmsClient, awb, action, idempotencyKey, now);
    case "ADDRESS_UPDATE":
      return executeAddressUpdate(tmsClient, awb, action.payload, idempotencyKey);
    case "SWITCH_TO_PREPAID":
      return executePrepaid(tmsClient, awb, idempotencyKey);
    case "CUSTOMER_REFUSAL":
    case "NOT_ORDERED":
      return executeRto(tmsClient, awb, action.payload?.reason, idempotencyKey);
    case "OPT_OUT":
      return executeOptOut(tmsClient, awb, idempotencyKey);
    default:
      throw new Error(`Unsupported action: ${action?.type}`);
  }
}
