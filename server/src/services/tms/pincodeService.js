/**
 * Adapter for the verified Dellivery TMS pincode endpoint:
 *   GET /v1/pincodes/{pincode}
 *   Response: { pincode: "560038", valid: true, serviceable: true }
 */
export function parseTmsPincodeResponse(raw) {
  if (!raw || typeof raw !== "object") {
    return { valid: false, serviceable: false, pincode: null, source: "TMS" };
  }
  return {
    pincode: raw.pincode ? String(raw.pincode) : null,
    valid: Boolean(raw.valid),
    serviceable: Boolean(raw.serviceable),
    source: "TMS",
  };
}

export async function checkPincodeServiceability(tmsClient, pincode) {
  const clean = String(pincode || "").trim();
  if (!/^[1-9]\d{5}$/.test(clean)) {
    return { pincode: clean, valid: false, serviceable: false, source: "LOCAL_FORMAT" };
  }
  const response = await tmsClient.get(`/v1/pincodes/${encodeURIComponent(clean)}`);
  return parseTmsPincodeResponse(response);
}
