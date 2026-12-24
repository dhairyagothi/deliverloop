/**
 * Inspects a real GET /v1/shipments/{awb} response from the Dellivery TMS sandbox:
 * {
 *   awb, status, payment_mode, address: { line1, city, pincode },
 *   next_attempt, opted_out,
 *   timeline: [{ at, event, detail }]
 * }
 *
 * Returns:
 *   true  -> action confirmed APPLIED
 *   false -> authoritative shipment state confirms NOT_APPLIED
 *   null  -> insufficient / uncertain evidence (UNKNOWN)
 */
export function verifyTmsAction(shipmentResponse, action) {
  if (!shipmentResponse || typeof shipmentResponse !== "object") {
    return null;
  }

  const timeline = Array.isArray(shipmentResponse.timeline) ? shipmentResponse.timeline : [];
  const status = String(shipmentResponse.status || "").toUpperCase();
  const payload = action?.payload || {};

  switch (action?.type) {
    case "RESCHEDULE_DELIVERY": {
      if (
        shipmentResponse.next_attempt &&
        shipmentResponse.next_attempt.date === payload.date &&
        shipmentResponse.next_attempt.slot === payload.slot
      ) {
        return true;
      }
      const matchingEvent = timeline.find(
        (ev) =>
          String(ev?.event || "").toUpperCase().includes("REATTEMPT") &&
          String(ev?.detail || "").includes(payload.date || "") &&
          String(ev?.detail || "").toLowerCase().includes(String(payload.slot || "").toLowerCase())
      );
      if (matchingEvent) return true;
      if (status === "NDR" && !shipmentResponse.next_attempt) {
        return false;
      }
      return null;
    }

    case "ADDRESS_UPDATE": {
      if (
        shipmentResponse.address?.pincode &&
        payload.pincode &&
        shipmentResponse.address.pincode === payload.pincode
      ) {
        const lineMatch =
          !payload.line1 ||
          String(shipmentResponse.address.line1 || "")
            .toLowerCase()
            .includes(String(payload.line1).toLowerCase().slice(0, 12));
        if (lineMatch) return true;
      }
      const addrEvent = timeline.find((ev) =>
        String(ev?.event || "").toUpperCase().includes("ADDRESS")
      );
      if (addrEvent) return true;
      if (shipmentResponse.address?.pincode && payload.pincode && shipmentResponse.address.pincode !== payload.pincode) {
        return false;
      }
      return null;
    }

    case "SWITCH_TO_PREPAID": {
      if (String(shipmentResponse.payment_mode || "").toUpperCase() === "PREPAID") {
        return true;
      }
      if (String(shipmentResponse.payment_mode || "").toUpperCase() === "COD") {
        return false;
      }
      return null;
    }

    case "CUSTOMER_REFUSAL": {
      if (status.includes("RTO")) return true;
      const rtoEvent = timeline.find((ev) =>
        String(ev?.event || "").toUpperCase().includes("RTO")
      );
      if (rtoEvent) return true;
      if (status === "NDR") return false;
      return null;
    }

    case "OPT_OUT": {
      if (shipmentResponse.opted_out === true) return true;
      if (shipmentResponse.opted_out === false) return false;
      return null;
    }

    default:
      return null;
  }
}

/**
 * Reconciles an uncertain write against GET /v1/shipments/{awb}.
 */
export async function reconcileAction({
  tmsClient,
  awb,
  action,
  verifyFn = verifyTmsAction,
}) {
  try {
    const shipment = await tmsClient.get(`/v1/shipments/${encodeURIComponent(awb)}`);
    const applied = verifyFn(shipment, action);

    if (applied === true) {
      return { status: "APPLIED", shipment };
    }
    if (applied === false) {
      return { status: "NOT_APPLIED", shipment };
    }
    return { status: "UNKNOWN", shipment };
  } catch (error) {
    return { status: "UNKNOWN", error: error?.message ?? String(error) };
  }
}
