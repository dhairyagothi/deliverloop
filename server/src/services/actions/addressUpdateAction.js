import { validateAction } from "./actionValidator.js";
import { checkPincodeServiceability } from "../tms/pincodeService.js";

export class UnserviceablePincodeError extends Error {
  constructor(pincode) {
    super(`Delivery is not serviceable at pincode ${pincode}`);
    this.name = "UnserviceablePincodeError";
    this.status = 422;
    this.code = "PINCODE_NOT_SERVICEABLE";
  }
}

export async function executeAddressUpdate(tmsClient, awb, address, idempotencyKey) {
  const payload = validateAction({ type: "ADDRESS_UPDATE", payload: address });

  // Mandatory TMS pincode serviceability pre-check before writing address.
  const serviceability = await checkPincodeServiceability(tmsClient, payload.pincode);
  if (!serviceability.valid || !serviceability.serviceable) {
    throw new UnserviceablePincodeError(payload.pincode);
  }

  return tmsClient.post(
    `/v1/shipments/${encodeURIComponent(awb)}/address`,
    payload,
    { idempotencyKey, allowWriteRetry: true }
  );
}
