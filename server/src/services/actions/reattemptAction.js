import { validateAction } from "./actionValidator.js";

export async function executeReattempt(tmsClient, awb, action, idempotencyKey, now = new Date()) {
  const payload = validateAction(action, now);
  return tmsClient.post(
    `/v1/shipments/${encodeURIComponent(awb)}/reattempt`,
    payload,
    { idempotencyKey, allowWriteRetry: true }
  );
}
