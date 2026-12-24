import { validateAction } from "./actionValidator.js";

export async function executeReattempt(tmsClient, awb, action, idempotencyKey) {
  const payload = validateAction(action);
  return tmsClient.post(
    `/v1/shipments/${encodeURIComponent(awb)}/reattempt`,
    payload,
    { idempotencyKey, allowWriteRetry: true }
  );
}
