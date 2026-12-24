/**
 * Maps real Dellivery TMS NDR reason codes (verified from dellivery_pack_v1.1)
 * to internal workflows and localized opening messages.
 */
export const REASON_CODE_ALIASES = {
  CUSTOMER_NOT_REACHABLE: "CUSTOMER_NOT_REACHABLE",
  UNREACHABLE: "CUSTOMER_NOT_REACHABLE",
  CUSTOMER_UNAVAILABLE: "CUSTOMER_NOT_REACHABLE",
  FUTURE_DELIVERY_REQUESTED: "FUTURE_DELIVERY_REQUESTED",
  ADDRESS_ISSUE: "ADDRESS_ISSUE",
  WRONG_ADDRESS: "ADDRESS_ISSUE",
  CUSTOMER_REFUSED: "CUSTOMER_REFUSED",
  NOT_ORDERED: "CUSTOMER_REFUSED",
  COD_NOT_READY: "COD_NOT_READY",
};

export const NDR_WORKFLOWS = {
  CUSTOMER_NOT_REACHABLE: {
    objective: "RESCHEDULE_DELIVERY",
    requiredFields: ["preferredDate", "preferredSlot"],
    opening: {
      ENGLISH:
        "Hello! We attempted to deliver your order today but couldn't reach you. Would you like to reschedule for morning, afternoon, or evening (today to 3 days ahead, excluding Sunday)?",
      HINDI:
        "नमस्ते! आज हम आपका ऑर्डर डिलीवर करने आए थे, लेकिन आपसे संपर्क नहीं हो पाया। क्या आप डिलीवरी को फिर से शेड्यूल करना चाहते हैं (सुबह, दोपहर या शाम)?",
      HINGLISH:
        "Namaste! Aaj hum aapka order deliver karne aaye the, par aapse contact nahi ho paaya. Kya aap delivery reschedule karna chahenge (subah, dopahar, ya shaam)?",
      TAMIL:
        "வணக்கம்! இன்று உங்கள் ஆர்டரை டெலிவரி செய்ய முயற்சித்தோம், ஆனால் உங்களைத் தொடர்புகொள்ள முடியவில்லை. டெலிவரியை மீண்டும் எப்போது (காலை, மதியம் அல்லது மாலை) செய்யலாம்?",
    },
  },
  FUTURE_DELIVERY_REQUESTED: {
    objective: "RESCHEDULE_DELIVERY",
    requiredFields: ["preferredDate", "preferredSlot"],
    opening: {
      ENGLISH:
        "Hello! We received a request to deliver your order on a later date. Please share your preferred date (within the next 3 days, excluding Sunday) and slot (morning, afternoon, or evening).",
      HINDI:
        "नमस्ते! आपका ऑर्डर बाद की तारीख पर डिलीवर करने का अनुरोध मिला है। कृपया अगले 3 दिनों (रविवार छोड़कर) में अपनी पसंदीदा तारीख और समय (सुबह, दोपहर या शाम) बताएं।",
      HINGLISH:
        "Namaste! Aapka order baad mein deliver karne ki request mili hai. Please agle 3 din (Sunday chhodkar) mein date aur slot (subah, dopahar, ya shaam) batayein.",
      TAMIL:
        "வணக்கம்! உங்கள் ஆர்டரை பின்னர் டெலிவரி செய்யக் கோரிக்கை கிடைத்துள்ளது. அடுத்த 3 நாட்களில் (ஞாயிறு தவிர) உங்களுக்கு வசதியான தேதி மற்றும் நேரம் (காலை, மதியம் அல்லது மாலை) கூறுங்கள்.",
    },
  },
  ADDRESS_ISSUE: {
    objective: "ADDRESS_UPDATE",
    requiredFields: ["line1", "landmark", "pincode"],
    opening: {
      ENGLISH:
        "Hello! We couldn't complete your delivery because of an address issue. Please share your complete house/flat address, a nearby landmark, and the 6-digit pincode.",
      HINDI:
        "नमस्ते! पते की समस्या के कारण आपकी डिलीवरी पूरी नहीं हो पाई। कृपया अपना पूरा पता (मकान/फ्लैट नंबर), पास का लैंडमार्क और 6 अंकों का पिनकोड बताएं।",
      HINGLISH:
        "Namaste! Address issue ki wajah se delivery nahi ho paayi. Please apna complete house/flat address, landmark, aur 6-digit pincode bhej dein.",
      TAMIL:
        "வணக்கம்! முகவரி சிக்கல் காரணமாக உங்கள் டெலிவரி முடியவில்லை. தயவுசெய்து உங்கள் முழு முகவரி, அருகிலுள்ள அடையாளம் (landmark) மற்றும் 6 இலக்க பின்கோடைப் பகிரவும்.",
    },
  },
  CUSTOMER_REFUSED: {
    objective: "CONFIRM_REFUSAL",
    requiredFields: [],
    opening: {
      ENGLISH:
        "Hello! We received an update that the delivery was refused or not recognized. Would you still like to receive this order, or should we return it?",
      HINDI:
        "नमस्ते! हमें जानकारी मिली है कि डिलीवरी स्वीकार नहीं की गई थी। क्या आप यह ऑर्डर अभी भी लेना चाहते हैं, या इसे वापस भेज दिया जाए?",
      HINGLISH:
        "Namaste! Humein update mila hai ki delivery refuse ki gayi thi. Kya aap yeh order abhi bhi lena chahte hain, ya return kar dein?",
      TAMIL:
        "வணக்கம்! இந்த டெலிவரி மறுக்கப்பட்டதாகத் தகவல் கிடைத்துள்ளது. நீங்கள் இந்த ஆர்டரைப் பெற விரும்புகிறீர்களா அல்லது திருப்பி அனுப்பலாமா?",
    },
  },
  COD_NOT_READY: {
    objective: "SWITCH_TO_PREPAID",
    requiredFields: [],
    opening: {
      ENGLISH:
        "Hello! Cash wasn't ready during our delivery attempt. Would you like to switch to prepaid (online payment link) or schedule another delivery slot?",
      HINDI:
        "नमस्ते! डिलीवरी के समय नकद उपलब्ध नहीं था। क्या आप ऑनलाइन भुगतान (प्रीपेड लिंक) पर स्विच करना चाहते हैं या दूसरी डिलीवरी तारीख तय करना चाहते हैं?",
      HINGLISH:
        "Namaste! Delivery ke time cash ready nahi tha. Kya aap online payment (prepaid link) par switch karna chahenge ya koi aur slot fix karein?",
      TAMIL:
        "வணக்கம்! டெலிவரி நேரத்தில் பணம் தயாராக இல்லை. நீங்கள் ஆன்லைன் பேமெண்ட் (prepaid link) மாற்ற விரும்புகிறீர்களா அல்லது வேறு நேரத்தில் டெலிவரி செய்யலாமா?",
    },
  },
};

export function normalizeReasonCode(reason) {
  const key = String(reason || "")
    .toUpperCase()
    .trim()
    .replace(/[\s-]+/g, "_");
  return REASON_CODE_ALIASES[key] ?? "CUSTOMER_NOT_REACHABLE";
}

export function normalizeOpeningLanguage(lang) {
  const v = String(lang || "").toLowerCase().trim();
  if (v === "hi" || v === "hindi") return "HINDI";
  if (v === "ta" || v === "tamil") return "TAMIL";
  if (v === "hinglish") return "HINGLISH";
  return "ENGLISH";
}

export function getWorkflow(reason) {
  const canonical = normalizeReasonCode(reason);
  return (
    NDR_WORKFLOWS[canonical] ?? {
      objective: "HUMAN_REVIEW",
      requiredFields: [],
      opening: {
        ENGLISH:
          "Hello! We need a quick confirmation regarding your delivery. How would you like to proceed?",
        HINDI:
          "नमस्ते! आपकी डिलीवरी के बारे में एक छोटी जानकारी चाहिए। आप कैसे आगे बढ़ना चाहेंगे?",
        HINGLISH:
          "Namaste! Aapki delivery ke baare mein confirmation chahiye. Aap kya prefer karenge?",
        TAMIL:
          "வணக்கம்! உங்கள் டெலிவரி குறித்துச் சிறிய உறுதிப்படுத்தல் தேவை. நீங்கள் எப்படித் தொடர விரும்புகிறீர்கள்?",
      },
    }
  );
}

export function getOpeningMessage(reason, preferredLanguage = null) {
  const workflow = getWorkflow(reason);
  const lang = normalizeOpeningLanguage(preferredLanguage);
  return workflow.opening[lang] ?? workflow.opening.ENGLISH;
}
