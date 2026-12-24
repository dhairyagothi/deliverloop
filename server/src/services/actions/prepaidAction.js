export async function executePrepaid(tmsClient, awb, idempotencyKey) {
  return tmsClient.post(
    `/v1/shipments/${encodeURIComponent(awb)}/payment-mode`,
    { mode: "prepaid" },
    { idempotencyKey, allowWriteRetry: true }
  );
}
