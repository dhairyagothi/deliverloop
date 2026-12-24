/**
 * Masks PII (Indian mobile numbers, emails, 6-digit pincodes when requested,
 * and street-level address lines) before sending text to external LLMs or logs.
 */
export function maskPii(text) {
  if (!text) return "";
  let masked = String(text);

  // Indian mobile numbers
  masked = masked.replace(/(?:\+91[\s-]?)?[6-9]\d{9}/g, "[PHONE_MASKED]");

  // Email addresses
  masked = masked.replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[EMAIL_MASKED]");

  // Mask common street address patterns when sending free text to an external LLM
  masked = masked.replace(
    /\b(?:Flat|House|Plot|Door|No\.?|Apt|Apartment)\s*[\w/-]+[^.\n]{0,80}(?:pincode|pin|பின்கோடு|पिनकोड)?/gi,
    "[ADDRESS_MASKED]"
  );

  return masked;
}

/**
 * Local protected extraction of address fields (line1, landmark, pincode)
 * so raw customer addresses never need to be sent to a third-party LLM.
 * Handles English, Hinglish, Hindi, and Tamil patterns from dellivery_pack_v1.1.
 */
export function extractAddressLocally(text) {
  const raw = String(text || "").trim();
  if (!raw) {
    return { line1: null, landmark: null, pincode: null, rawPincodeCandidate: null, invalidPincode: false };
  }

  // Extract pincode token explicitly mentioned after pincode/pin/पिनकोड/பின்கோடு or standalone 5-6 digits
  let rawPincodeCandidate = null;
  const labeledPin = raw.match(/(?:pincode|pin\s*code|pin|पिनकोड|பின்கோடு)\s*[:\-]?\s*(\d{4,7})/i);
  if (labeledPin) {
    rawPincodeCandidate = labeledPin[1];
  } else {
    const standalone = raw.match(/\b(\d{5,7})\b/);
    if (standalone) {
      rawPincodeCandidate = standalone[1];
    }
  }

  const isValidFormat = rawPincodeCandidate !== null && /^\d{6}$/.test(rawPincodeCandidate);
  const pincode = isValidFormat ? rawPincodeCandidate : null;
  const invalidPincode = rawPincodeCandidate !== null && !isValidFormat;

  // Strip leading complaint sentence ("Address galat hai.", "The address is wrong.", etc.)
  let body = raw
    .replace(
      /^(?:the\s+address\s+is\s+wrong\.?\s*(?:it\s+is)?|address\s+galat\s+hai\.?|ghar\s+ka\s+number\s+missing\s+tha\.?|wrong\s+address\.?|पता\s+गलत\s+है।?|முகவரி\s+தவறு\.?)\s*/i,
      ""
    )
    .trim();

  // Extract landmark before removing pincode suffix
  let landmark = null;
  let line1 = null;

  // English: "... , near SBI ATM, pincode 560038" or "landmark Hanuman temple"
  const enNear = body.match(/,\s*(?:near|landmark|opp(?:osite)?|behind)\s+([^,।]+?)(?:,\s*(?:pincode|pin\s*code|pin|पिनकोड|பின்கோடு)|\s*$)/i);
  // Hinglish: "... , Reliance Fresh ke paas, pincode 226010"
  const hinglishPaas = body.match(/,\s*([^,।]+?)\s+ke\s+(?:paas|samne|saamne|peeche)\b/i);
  // Hindi: "... , SBI ATM के पास, पिनकोड 226010"
  const hiPaas = body.match(/,\s*([^,।]+?)\s+के\s+(?:पास|सामने|पीछे)/i);
  // Tamil: "... , Government school அருகில், பின்கோடு 641012"
  const taNear = body.match(/,\s*([^,।]+?)\s+(?:அருகில்|பக்கத்தில்|எதிரில்)/i);

  const landmarkMatch = enNear || hinglishPaas || hiPaas || taNear;
  if (landmarkMatch) {
    landmark = landmarkMatch[1].trim().replace(/[.,।]+$/, "");
    const idx = body.indexOf(landmarkMatch[0]);
    if (idx > 0) {
      line1 = body.slice(0, idx).trim().replace(/[.,।]+$/, "");
    }
  } else if (/(?:flat|house|plot|sector|road|street|nagar|colony|apartments?|cross|lane|extension|block)/i.test(body)) {
    // Line1 present without explicit landmark keyword
    const cleaned = body
      .replace(/,?\s*(?:pincode|pin\s*code|pin|पिनकोड|பின்கோடு)\s*[:\-]?\s*\d{4,7}.*$/i, "")
      .trim()
      .replace(/[.,।]+$/, "");
    if (cleaned.length >= 6) {
      line1 = cleaned;
    }
  }

  return {
    line1: line1 || null,
    landmark: landmark || null,
    pincode,
    rawPincodeCandidate,
    invalidPincode,
  };
}
