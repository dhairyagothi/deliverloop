import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";

/**
 * Sends a WhatsApp message using Twilio's REST Messages API (no extra SDK bloat).
 */
export async function sendWhatsAppMessage({ to, text, fetchImpl = fetch }) {
  if (!to || !String(to).startsWith("whatsapp:")) {
    throw new Error("Invalid WhatsApp recipient (expected whatsapp:+<digits>)");
  }
  if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN) {
    logger.warn("Twilio credentials not configured; skipping outbound WhatsApp send", {
      toMasked: "whatsapp:****",
    });
    return { skipped: true };
  }

  const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(
    env.TWILIO_ACCOUNT_SID
  )}/Messages.json`;

  const body = new URLSearchParams({
    From: env.TWILIO_WHATSAPP_FROM,
    To: to,
    Body: text,
  });

  const auth = Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString("base64");
  const response = await fetchImpl(url, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Twilio API failed (${response.status}): ${errText.slice(0, 200)}`);
  }

  return response.json();
}
