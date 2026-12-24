import { env } from "../../config/env.js";
import { TmsClient } from "./tmsClient.js";
import { fetchAllPages } from "./pagination.js";

let defaultClient = null;

export function createTmsClient({ apiKey = env.TMS_API_KEY, baseURL = env.TMS_BASE_URL, ...rest } = {}) {
  return new TmsClient({
    baseURL,
    apiKey,
    authHeaderName: env.TMS_AUTH_HEADER_NAME,
    authPrefix: env.TMS_AUTH_PREFIX,
    ...rest,
  });
}

export function getDefaultTmsClient() {
  if (!defaultClient) {
    defaultClient = createTmsClient();
  }
  return defaultClient;
}

/**
 * Fetch a single page of NDR events from the Dellivery TMS sandbox.
 * Verified schema: { data: [...], page, per_page, total, next_page }
 */
export async function fetchNdrPage({
  status = "open",
  page = 1,
  perPage = 50,
  awb,
  client = getDefaultTmsClient(),
} = {}) {
  const params = new URLSearchParams({
    status,
    page: String(page),
    per_page: String(perPage),
  });
  if (awb) {
    params.set("awb", awb);
  }
  const response = await client.get(`/v1/ndr?${params.toString()}`);
  return {
    items: Array.isArray(response?.data) ? response.data : [],
    page: response?.page ?? page,
    perPage: response?.per_page ?? perPage,
    total: response?.total ?? null,
    nextPage: response?.next_page ?? null,
  };
}

export async function fetchAllNdrEvents({
  status = "open",
  perPage = 50,
  maxPages = 100,
  onPage,
  client = getDefaultTmsClient(),
} = {}) {
  return fetchAllPages(
    (page) => fetchNdrPage({ status, page, perPage, client }),
    { startPage: 1, maxPages, onPage }
  );
}

/**
 * Fetch shipment details, current status, and timeline by AWB.
 * Verified path: GET /v1/shipments/{awb}
 */
export async function fetchShipmentByAwb(awb, { client = getDefaultTmsClient() } = {}) {
  if (!awb) throw new Error("AWB is required");
  return client.get(`/v1/shipments/${encodeURIComponent(awb)}`);
}

/**
 * Check pincode validity & serviceability.
 * Verified path: GET /v1/pincodes/{pincode}
 */
export async function checkPincodeServiceability(pincode, { client = getDefaultTmsClient() } = {}) {
  if (!pincode) throw new Error("Pincode is required");
  return client.get(`/v1/pincodes/${encodeURIComponent(pincode)}`);
}
