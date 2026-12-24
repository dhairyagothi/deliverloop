export async function executeOptOut(tmsClient, awb, idempotencyKey) {
  return tmsClient.post(
    `/v1/shipments/${encodeURIComponent(awb)}/opt-out`,
    {},
    { idempotencyKey, allowWriteRetry: true }
  );
}
