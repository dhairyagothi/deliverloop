export async function executeRto(tmsClient, awb, reason, idempotencyKey) {
  const cleanReason = String(reason || "Customer confirmed refusal.").slice(0, 300);
  return tmsClient.post(
    `/v1/shipments/${encodeURIComponent(awb)}/rto`,
    { reason: cleanReason },
    { idempotencyKey, allowWriteRetry: true }
  );
}
