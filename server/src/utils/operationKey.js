import crypto from "node:crypto";

/**
 * Generates a deterministic Idempotency-Key for a logical operational action.
 * Retrying the same logical operation reuses the exact same key so the TMS dedupes it.
 */
export function generateIdempotencyKey({ shipmentId, actionType, outcomeId }) {
  const input = [String(shipmentId), String(actionType), String(outcomeId)].join(":");
  const hash = crypto.createHash("sha256").update(input).digest("hex");
  return `dl_${hash}`;
}
