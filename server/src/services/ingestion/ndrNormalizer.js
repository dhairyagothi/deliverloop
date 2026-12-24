import crypto from "node:crypto";
import { hashPhone } from "../../utils/crypto.js";

/**
 * Normalize a raw NDR event from the Dellivery TMS sandbox schema:
 * {
 *   ndr_id, awb, brand, reason_code, courier_remark,
 *   attempt_no, attempted_at, payment_mode, cod_amount,
 *   customer: { name, phone, preferred_language },
 *   address: { line1, city, pincode },
 *   items: [{ sku, name, qty }]
 * }
 *
 * NOTE: Raw phone numbers and full street addresses (line1) are intentionally
 * excluded from safePayload to comply with Dellivery's legal constraints.
 */
export function normalizeNdr(raw) {
  if (!raw || typeof raw !== "object") {
    throw new Error("NDR record must be an object");
  }

  const awb = raw.awb ? String(raw.awb).trim() : "";
  const reason = raw.reason_code ? String(raw.reason_code).trim() : "";

  if (!awb) {
    throw new Error("NDR record missing required field: awb");
  }
  if (!reason) {
    throw new Error(`NDR record for ${awb} missing required field: reason_code`);
  }

  const parsedDate = raw.attempted_at ? new Date(raw.attempted_at) : null;
  const eventAt = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : null;

  const ndrId = raw.ndr_id ? String(raw.ndr_id).trim() : null;
  const attemptNo =
    raw.attempt_no !== undefined && raw.attempt_no !== null
      ? Number(raw.attempt_no)
      : null;

  // Deterministic deduplication key: prefer TMS ndr_id, else hash stable fields.
  const sourceEventKey =
    ndrId ||
    crypto
      .createHash("sha256")
      .update(`${awb}|${reason}|${attemptNo ?? ""}|${eventAt ? eventAt.toISOString() : ""}`)
      .digest("hex")
      .slice(0, 32);

  const items = Array.isArray(raw.items)
    ? raw.items.map((item) => ({
        sku: item?.sku ?? null,
        name: item?.name ?? null,
        qty: item?.qty ?? 1,
      }))
    : [];

  return {
    awb,
    ndrId,
    sourceEventKey,
    brand: raw.brand ? String(raw.brand).trim() : null,
    reason,
    courierRemark: raw.courier_remark ? String(raw.courier_remark).trim() : null,
    attemptNo: Number.isFinite(attemptNo) ? attemptNo : null,
    shipmentStatus: raw.status ? String(raw.status).trim() : "NDR",
    paymentMode: raw.payment_mode ? String(raw.payment_mode).trim() : null,
    codAmount:
      raw.cod_amount !== undefined && raw.cod_amount !== null
        ? Number(raw.cod_amount)
        : null,
    preferredLanguage: raw.customer?.preferred_language
      ? String(raw.customer.preferred_language).trim()
      : null,
    customerPhoneHash: hashPhone(raw.customer?.phone),
    city: raw.address?.city ? String(raw.address.city).trim() : null,
    pincode: raw.address?.pincode ? String(raw.address.pincode).trim() : null,
    eventAt,
    // Strictly whitelisted, PII-free payload stored alongside the NDR event.
    safePayload: {
      ndr_id: ndrId,
      brand: raw.brand ?? null,
      reason_code: reason,
      courier_remark: raw.courier_remark ?? null,
      attempt_no: Number.isFinite(attemptNo) ? attemptNo : null,
      payment_mode: raw.payment_mode ?? null,
      cod_amount: raw.cod_amount ?? null,
      city: raw.address?.city ?? null,
      pincode: raw.address?.pincode ?? null,
      preferred_language: raw.customer?.preferred_language ?? null,
      items,
    },
  };
}
