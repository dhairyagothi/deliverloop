const DEFAULT_ALLOWED_ACTIONS = {
  CUSTOMER_NOT_REACHABLE: ["RESCHEDULE_DELIVERY", "ADDRESS_UPDATE", "SWITCH_TO_PREPAID", "CUSTOMER_REFUSAL", "OPT_OUT"],
  FUTURE_DELIVERY_REQUESTED: ["RESCHEDULE_DELIVERY", "SWITCH_TO_PREPAID", "CUSTOMER_REFUSAL", "OPT_OUT"],
  ADDRESS_ISSUE: ["ADDRESS_UPDATE", "RESCHEDULE_DELIVERY", "CUSTOMER_REFUSAL", "OPT_OUT"],
  CUSTOMER_REFUSED: ["CUSTOMER_REFUSAL", "RESCHEDULE_DELIVERY", "OPT_OUT"],
  COD_NOT_READY: ["SWITCH_TO_PREPAID", "RESCHEDULE_DELIVERY", "CUSTOMER_REFUSAL", "OPT_OUT"],
};

const INELIGIBLE_SHIPMENT_STATUSES = new Set(["DELIVERED", "RTO", "RTO_INITIATED", "CANCELLED"]);

export function isActionAllowed(ndrReason, actionType, shipmentStatus = "NDR") {
  if (actionType === "OPT_OUT") {
    return true; // STOP is always permitted regardless of shipment state.
  }
  const normalizedStatus = String(shipmentStatus || "").toUpperCase();
  if (INELIGIBLE_SHIPMENT_STATUSES.has(normalizedStatus)) {
    return false;
  }
  const normalizedReason = String(ndrReason || "").toUpperCase().trim();
  const allowed = DEFAULT_ALLOWED_ACTIONS[normalizedReason] ?? ["RESCHEDULE_DELIVERY", "OPT_OUT"];
  return allowed.includes(actionType);
}
