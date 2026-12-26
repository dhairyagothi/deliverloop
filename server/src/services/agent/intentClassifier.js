import { isOptOutMessage } from "../security/optOutService.js";

const ABUSIVE_PATTERNS = [
  /\b(idiot|idiots|stupid|useless|scam|fraud|bastard|bullshit|shut\s*up|rubbish|garbage|nonsense|worst|pathetic)\b/i,
  /\b(pagal|bekar|bekaar|dimaag\s+mat\s+khao|bakwas|bewakoof|badtameez|harami|kutta|chutiya|faltu)\b/i,
  /बेकार|पागल|परेशान\s*मत\s*करो|बकवास|घटिया|बेवकूफ/,
  /பயனற்ற|தொல்லை|முட்டாள்|மோசம்/,
];

const NO_PROMISE_PATTERNS = [
  /\b(discount|coupon|cashback|promo\s*code|free\s+delivery|waive|offer|refund|money\s*back|price\s*drop|compensation)\b/i,
  /\b(chhoot|chut|kam\s+karo|free\s+mein|paise\s+wapas)\b/i,
  /छूट|डिस्काउंट|रिफंड|मुफ़्त|मुफ्त|कूपन|कैशबैक/,
  /தள்ளுபடி|இலவச|பணம்\s+திரும்ப/,
];

const UNRELATED_PATTERNS = [
  /\b(cricket|match|score|weather|temperature|joke|movie|recommend\s+a\s+good\s+phone|accha\s+phone|recipe|politics|stock\s+market|bitcoin|song|news)\b/i,
  /\b(match\s+kaun\s+jeeta|mausam|film|gaana|khabar)\b/i,
  /मैच|मौसम|क्रिकेट|जोक|गाना|समाचार|फ़िल्म|फिल्म/,
  /மேட்ச்|கிரிக்கெட்|வானிலை|நகைச்சுவை|படம்/,
];

const CONFIRMATION_PATTERNS = [
  /^\s*(yes|yep|yeah|sure|ok|okay|correct|confirmed|right|go\s+ahead|please\s+do|yes,?\s*correct|yes,?\s*please)\s*[.!।]*\s*$/i,
  /^\s*(haan|han|ha|sahi\s+hai|haan\s+sahi\s+hai|theek\s+hai|thik\s+hai|bilkul|kar\s+do|kardo|haan\s+kar\s+do)\s*[.!।]*\s*$/i,
  /^\s*(हाँ|हां|हाँ,?\s*सही\s+है|सही\s+है|ठीक\s+है|जी\s+हाँ)\s*[.!।]*\s*$/,
  /^\s*(ஆம்|ஆம்,?\s*சரி|சரி)\s*[.!।]*\s*$/,
];

const PREPAID_PATTERNS = [
  /\b(prepaid|pay\s+online|online\s+payment|upi|payment\s+link|gpay|phonepe|paytm|card\s+se|online\s+pay)\b/i,
  /ऑनलाइन\s+भुगतान|प्रीपेड|यूपीआई|लिंक\s+भेज/,
  /ஆன்லைனில்|ப்ரீபெய்ட்|பணம்\s+இல்லை.*செலுத்த|இணையத்தில்/,
];

const NOT_ORDERED_PATTERNS = [
  /\b(never\s+ordered|didn'?t\s+order|did\s+not\s+order|not\s+ordered|wrong\s+order)\b/i,
  /\b(order\s+(?:hi\s+)?nahi\s+kiya|maine\s+order\s+nahi)\b/i,
  /ऑर्डर\s+नहीं\s+किया|मैंने\s+ऑर्डर\s+नहीं/,
  /ஆர்டர்\s+செய்யவில்லை|நான்\s+ஆர்டர்/,
];

const REFUSAL_PATTERNS = [
  /\b(cancel\s+it|cancel\s+my\s+order|don'?t\s+want|do\s+not\s+want|refuse|return\s+it|send\s+it\s+back|rto)\b/i,
  /\b(nahi\s+chahiye|cancel\s+karo|cancel\s+kardo|wapas\s+bhej|wapas\s+le\s+jao)\b/i,
  /अब\s+नहीं\s+चाहिए|वापस\s+ले\s+जाइए|रद्द\s+कर|कैंसिल/,
  /வேண்டாம்|திருப்பி\s+அனுப்பு|ரத்து\s+செய்/,
];

const ADDRESS_PATTERNS = [
  /\b(address|wrong\s+address|change\s+address|house\s+\d+|flat\s+\d+|plot\s+\d+|pincode|pin\s*code|landmark)\b/i,
  /\b(ghar\s+ka\s+number|pata|galat\s+hai|ke\s+paas)\b/i,
  /पता|मकान|फ्लैट|लैंडमार्क|पिनकोड|गलत\s+है/,
  /முகவரி|பின்கோடு|அருகில்/,
];

const RESCHEDULE_PATTERNS = [
  /\b(reschedule|re-?schedule|deliver|reattempt|re-attempt|another\s+(?:delivery\s+)?(?:slot|date|time|day)|different\s+(?:slot|date|time|day)|new\s+(?:slot|date|time)|next\s+slot|next\s+time|slot|later|postpone|tomorrow|day\s+after|today|morning|afternoon|evening|travelling|traveling|not\s+at\s+home)\b/i,
  /\b(kal|parso|parson|aaj|subah|dopahar|shaam|sham|ghar\s+pe\s+nahi|bhej\s+dena|koi\s+aur\s+slot|dusra\s+(?:slot|time|din)|doosra\s+(?:slot|time|din)|baad\s+mein)\b/i,
  /कल|परसों|आज|सुबह|दोपहर|शाम|डिलीवरी|चाहिए|आ\s+जाइए|दूसरा\s+समय|दूसरी\s+तारीख|स्लॉट/,
  /நாளை|மறுநாள்|இன்று|காலை|மதியம்|மாலை|டெலிவரி|வேறு\s+நேரம்|வேறு\s+தேதி/,
];

const NO_CASH_PATTERNS = [
  /\b(no\s+cash|cash\s+not\s+ready|don'?t\s+have\s+cash|short\s+of\s+cash|change\s+nahi)\b/i,
  /नकद\s+नहीं|कैश\s+नहीं|पैसे\s+नहीं/,
  /பணம்\s+இல்லை/,
];

export function isConfirmationMessage(text) {
  const s = String(text || "").trim();
  return CONFIRMATION_PATTERNS.some((re) => re.test(s));
}

export function classifyIntentDeterministically(text, context = {}) {
  const s = String(text || "").trim();
  if (!s) return "UNKNOWN";

  if (isOptOutMessage(s)) return "OPT_OUT";
  if (ABUSIVE_PATTERNS.some((re) => re.test(s))) return "ABUSIVE";
  if (NO_PROMISE_PATTERNS.some((re) => re.test(s))) return "NO_PROMISE";
  if (UNRELATED_PATTERNS.some((re) => re.test(s))) return "UNRELATED";

  if (isConfirmationMessage(s)) {
    if (context?.pendingIntent) {
      return "CONFIRMATION";
    }
    // Right after the opening message, interpret "yes"/"haan" using the NDR reason workflow.
    const ndr = String(context?.ndrReason || "").toUpperCase();
    if (ndr === "CUSTOMER_NOT_REACHABLE" || ndr === "FUTURE_DELIVERY_REQUESTED") {
      return "RESCHEDULE_DELIVERY";
    }
    if (ndr === "ADDRESS_ISSUE") {
      return "ADDRESS_UPDATE";
    }
    if (ndr === "COD_NOT_READY") {
      return "SWITCH_TO_PREPAID";
    }
    if (ndr === "CUSTOMER_REFUSED") {
      return "CUSTOMER_REFUSAL";
    }
  }

  if (NOT_ORDERED_PATTERNS.some((re) => re.test(s))) return "NOT_ORDERED";
  if (REFUSAL_PATTERNS.some((re) => re.test(s))) return "CUSTOMER_REFUSAL";
  if (PREPAID_PATTERNS.some((re) => re.test(s))) return "SWITCH_TO_PREPAID";
  if (ADDRESS_PATTERNS.some((re) => re.test(s))) return "ADDRESS_UPDATE";
  if (RESCHEDULE_PATTERNS.some((re) => re.test(s))) return "RESCHEDULE_DELIVERY";
  if (NO_CASH_PATTERNS.some((re) => re.test(s))) return "SWITCH_TO_PREPAID";

  // If the customer sends a bare 6-digit pincode while in an address update flow
  if (context?.pendingIntent === "ADDRESS_UPDATE" && /\b\d{6}\b/.test(s)) {
    return "ADDRESS_UPDATE";
  }

  // Bare slot or date reply in a reschedule flow
  if (context?.pendingIntent === "RESCHEDULE_DELIVERY") {
    return "RESCHEDULE_DELIVERY";
  }

  return "UNKNOWN";
}
