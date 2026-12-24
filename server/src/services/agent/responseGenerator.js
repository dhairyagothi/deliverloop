export function getSafeFallback(language) {
  const responses = {
    ENGLISH: "Sorry, I couldn't understand that completely. Could you please clarify how you'd like to proceed with your delivery?",
    HINDI: "माफ़ कीजिए, मैं आपकी बात पूरी तरह समझ नहीं पाया। कृपया थोड़ा स्पष्ट बताएं कि आप डिलीवरी के बारे में क्या चाहते हैं?",
    HINGLISH: "Sorry, main aapki baat clearly samajh nahi paaya. Please batayein aap delivery ke liye kya chahte hain?",
    TAMIL: "மன்னிக்கவும், உங்கள் செய்தியை என்னால் முழுமையாகப் புரிந்துகொள்ள முடியவில்லை. உங்கள் டெலிவரி குறித்து மீண்டும் தெளிவாகக் கூற முடியுமா?",
  };
  return responses[language] ?? responses.ENGLISH;
}

export const TEMPLATES = {
  OPT_OUT: {
    ENGLISH: "You have been opted out of automated delivery messages. We will not message you again.",
    HINDI: "आपको ऑटोमेटेड डिलीवरी मैसेज से हटा दिया गया है। अब हम आपको दोबारा मैसेज नहीं करेंगे।",
    HINGLISH: "Aapko automated delivery messages se opt-out kar diya gaya hai. Ab hum aapko message nahi karenge.",
    TAMIL: "தானியங்கி டெலிவரி செய்திகளிலிருந்து நீங்கள் நீக்கப்பட்டுள்ளீர்கள். இனி செய்திகள் அனுப்பப்படமாட்டாது.",
  },
  ABUSIVE_CLOSE: {
    ENGLISH: "I'm sorry for the frustration. I'll close this chat now—if you need help with your order, please contact Dellivery support.",
    HINDI: "आपको हुई असुविधा के लिए खेद है। मैं यह चैट अब बंद कर रहा हूँ। किसी भी सहायता के लिए कृपया Dellivery सपोर्ट से संपर्क करें।",
    HINGLISH: "Aapko hui pareshani ke liye sorry. Main yeh chat band kar raha hoon—agar order mein help chahiye to please Dellivery support se contact karein.",
    TAMIL: "உங்களுக்கு ஏற்பட்ட சிரமத்திற்கு வருந்துகிறோம். இந்த உரையாடலை இப்போது மூடுகிறேன். உதவிக்கு Dellivery ஆதரவைத் தொடர்புகொள்ளவும்.",
  },
  NO_PROMISE: {
    ENGLISH: "I'm sorry, I can't offer discounts, refunds, or free delivery. However, I can gladly schedule a re-attempt, switch your order to prepaid, or process a return if you prefer.",
    HINDI: "माफ़ कीजिए, मैं कोई छूट, रिफंड या मुफ्त डिलीवरी नहीं दे सकता। हालाँकि, मैं आपके लिए डिलीवरी री-शेड्यूल कर सकता हूँ, प्रीपेड पर स्विच कर सकता हूँ, या आप चाहें तो इसे वापस भेज सकता हूँ।",
    HINGLISH: "Sorry, main discount, refund ya free delivery offer nahi kar sakta. Agar aap chahein to main re-attempt schedule kar sakta hoon, prepaid link bhej sakta hoon, ya return mark kar sakta hoon.",
    TAMIL: "மன்னிக்கவும், என்னால் தள்ளுபடி, பணம் திரும்பப் பெறுதல் அல்லது இலவச டெலிவரி வழங்க முடியாது. இருப்பினும், டெலிவரியை மீண்டும் திட்டமிடலாம் அல்லது ஆர்டரைத் திருப்பி அனுப்பலாம்.",
  },
  REDIRECT: {
    ENGLISH: "I can only help with your pending delivery! Would you like to reschedule a slot, update the address, or switch to online payment?",
    HINDI: "मैं केवल आपकी डिलीवरी से जुड़ी मदद कर सकता हूँ। क्या आप डिलीवरी का समय बदलना चाहते हैं, पता अपडेट करना चाहते हैं, या ऑनलाइन भुगतान करना चाहते हैं?",
    HINGLISH: "Main sirf aapki delivery mein help kar sakta hoon! Kya aap delivery reschedule karna chahenge, address update karna hai, ya online payment?",
    TAMIL: "உங்கள் டெலிவரி தொடர்பாக மட்டுமே என்னால் உதவ முடியும்! டெலிவரி நேரத்தை மாற்றலாமா, முகவரியைப் புதுப்பிக்கலாமா, அல்லது ஆன்லைனில் செலுத்தலாமா?",
  },
  ASK_REATTEMPT_BOTH: {
    ENGLISH: "Sure! Which date (today to 3 days ahead, excluding Sunday) and time slot (morning, afternoon, or evening) works best for you?",
    HINDI: "जी ज़रूर! कृपया अगले 3 दिनों (रविवार छोड़कर) में अपनी पसंदीदा तारीख और समय (सुबह, दोपहर या शाम) बताएं।",
    HINGLISH: "Bilkul! Agle 3 din (Sunday chhodkar) mein kaunsi date aur slot (subah, dopahar, ya shaam) sahi rahega?",
    TAMIL: "நிச்சயமாக! அடுத்த 3 நாட்களில் (ஞாயிறு தவிர) உங்களுக்கு வசதியான தேதி மற்றும் நேரம் (காலை, மதியம் அல்லது மாலை) கூறுங்கள்.",
  },
  ASK_REATTEMPT_SLOT: {
    ENGLISH: "Got the date! Which slot works best for you: morning, afternoon, or evening?",
    HINDI: "तारीख नोट कर ली है! कौन सा समय सही रहेगा: सुबह, दोपहर या शाम?",
    HINGLISH: "Date note kar li! Kaunsa slot theek rahega: subah, dopahar, ya shaam?",
    TAMIL: "தேதியைக் குறித்துக்கொண்டேன்! எந்த நேரம் வசதியாக இருக்கும்: காலை, மதியம் அல்லது மாலை?",
  },
  ASK_REATTEMPT_DATE: {
    ENGLISH: "Got the time slot! Which date (today to 3 days ahead, excluding Sunday) would you prefer?",
    HINDI: "समय नोट कर लिया है! कृपया अगले 3 दिनों (रविवार छोड़कर) में कौन सी तारीख सही रहेगी बताएं।",
    HINGLISH: "Slot note kar liya! Agle 3 din (Sunday chhodkar) mein kaunsi date sahi rahegi?",
    TAMIL: "நேரத்தைக் குறித்துக்கொண்டேன்! அடுத்த 3 நாட்களில் (ஞாயிறு தவிர) எந்தத் தேதி வசதியாக இருக்கும்?",
  },
  INVALID_PINCODE: {
    ENGLISH: "That pincode doesn't look valid—please share a valid 6-digit pincode so I can verify serviceability.",
    HINDI: "यह पिनकोड सही नहीं लग रहा है—कृपया एक मान्य 6 अंकों का पिनकोड बताएं।",
    HINGLISH: "Yeh pincode valid nahi lag raha—please sahi 6-digit pincode share karein.",
    TAMIL: "அந்த பின்கோடு தவறாக உள்ளது—தயவுசெய்து சரியான 6 இலக்க பின்கோடைக் கூறுங்கள்.",
  },
  ASK_ADDRESS_MISSING: {
    ENGLISH: "Thanks! To update your address, please share your full house/flat number, a nearby landmark, and the 6-digit pincode.",
    HINDI: "धन्यवाद! पता अपडेट करने के लिए कृपया अपना मकान/फ्लैट नंबर, पास का लैंडमार्क और 6 अंकों का पिनकोड बताएं।",
    HINGLISH: "Thanks! Address update karne ke liye please house/flat number, nearby landmark aur 6-digit pincode share karein.",
    TAMIL: "நன்றி! முகவரியைப் புதுப்பிக்க முழு முகவரி, அருகிலுள்ள அடையாளம் மற்றும் 6 இலக்க பின்கோடைப் பகிரவும்.",
  },
};

export function formatConfirmPrompt(intent, language, details = {}) {
  if (intent === "RESCHEDULE_DELIVERY") {
    const { date, slot, adjustedFromSunday } = details;
    const sunNote = adjustedFromSunday
      ? {
          ENGLISH: " (Sunday isn't available, so we picked the nearest day.)",
          HINDI: " (रविवार को डिलीवरी नहीं होती, इसलिए नजदीकी दिन चुना गया है।)",
          HINGLISH: " (Sunday ko delivery nahi hoti, isliye nearest day pick kiya hai.)",
          TAMIL: " (ஞாயிறு டெலிவரி இல்லை என்பதால் அருகிலுள்ள நாள் தேர்ந்தெடுக்கப்பட்டது.)",
        }[language] || ""
      : "";
    return (
      {
        ENGLISH: `Just to confirm: reschedule delivery for ${date} (${slot})${sunNote}?`,
        HINDI: `पुष्टि के लिए: क्या डिलीवरी ${date} (${slot}) को री-शेड्यूल करें${sunNote}?`,
        HINGLISH: `Confirm kar dein: delivery ${date} (${slot}) ke liye reschedule karein${sunNote}?`,
        TAMIL: `உறுதிப்படுத்தவும்: டெலிவரியை ${date} (${slot}) அன்று மாற்றலாமா${sunNote}?`,
      }[language] || `Just to confirm: reschedule delivery for ${date} (${slot})?`
    );
  }
  if (intent === "ADDRESS_UPDATE") {
    const { line1, landmark, pincode } = details;
    return (
      {
        ENGLISH: `Please confirm your updated address: ${line1}${landmark ? `, near ${landmark}` : ""}, pincode ${pincode}. Is this correct?`,
        HINDI: `कृपया अपना नया पता कन्फर्म करें: ${line1}${landmark ? `, ${landmark} के पास` : ""}, पिनकोड ${pincode}। क्या यह सही है?`,
        HINGLISH: `Please apna updated address confirm karein: ${line1}${landmark ? `, ${landmark} ke paas` : ""}, pincode ${pincode}. Sahi hai?`,
        TAMIL: `உங்கள் புதிய முகவரியை உறுதிப்படுத்தவும்: ${line1}${landmark ? `, ${landmark} அருகில்` : ""}, பின்கோடு ${pincode}. இது சரியா?`,
      }[language] || `Please confirm: ${line1}, pincode ${pincode}. Correct?`
    );
  }
  if (intent === "SWITCH_TO_PREPAID") {
    return (
      {
        ENGLISH: "Just to confirm: would you like to switch this order to prepaid and receive a payment link?",
        HINDI: "पुष्टि के लिए: क्या आप इस ऑर्डर को प्रीपेड में बदलना चाहते हैं ताकि ऑनलाइन पेमेंट लिंक भेजा जा सके?",
        HINGLISH: "Confirm kar dein: is order ko prepaid par switch karke payment link bhejein?",
        TAMIL: "உறுதிப்படுத்தவும்: இந்த ஆர்டரை ஆன்லைன் பேமெண்ட் (prepaid) ஆக மாற்றலாமா?",
      }[language] || "Confirm switching this order to prepaid?"
    );
  }
  if (intent === "CUSTOMER_REFUSAL" || intent === "NOT_ORDERED") {
    return (
      {
        ENGLISH: "Just to confirm: you would like to cancel/return (RTO) this order?",
        HINDI: "पुष्टि के लिए: क्या आप इस ऑर्डर को रद्द करके वापस (RTO) भेजना चाहते हैं?",
        HINGLISH: "Confirm kar dein: aap is order ko cancel/return (RTO) karna chahte hain?",
        TAMIL: "உறுதிப்படுத்தவும்: இந்த ஆர்டரை ரத்து செய்து திருப்பி அனுப்ப (RTO) விரும்புகிறீர்களா?",
      }[language] || "Confirm returning this order (RTO)?"
    );
  }
  return getSafeFallback(language);
}

export function formatPendingActionText(intent, language, details = {}) {
  if (intent === "RESCHEDULE_DELIVERY") {
    return (
      {
        ENGLISH: `Got it! I'm submitting your reschedule request for ${details.date} (${details.slot}). I'll confirm once the TMS updates.`,
        HINDI: `धन्यवाद! मैं ${details.date} (${details.slot}) के लिए आपका री-शेड्यूल अनुरोध प्रोसेस कर रहा हूँ।`,
        HINGLISH: `Bilkul! Main ${details.date} (${details.slot}) ke liye aapki reschedule request process kar raha hoon.`,
        TAMIL: `சரி! ${details.date} (${details.slot}) அன்று டெலிவரி மாற்றக் கோரிக்கையைச் செயல்படுத்துகிறேன்.`,
      }[language] || `Processing reschedule for ${details.date} (${details.slot}).`
    );
  }
  if (intent === "ADDRESS_UPDATE") {
    return (
      {
        ENGLISH: `Got it! I'm submitting your address update (pincode ${details.pincode}) for verification and TMS update.`,
        HINDI: `धन्यवाद! मैं आपका पता (पिनकोड ${details.pincode}) सत्यापन और अपडेट के लिए भेज रहा हूँ।`,
        HINGLISH: `Bilkul! Main aapka updated address (pincode ${details.pincode}) verify karke TMS update ke liye bhej raha hoon.`,
        TAMIL: `சரி! உங்கள் முகவரி மாற்றத்தை (பின்கோடு ${details.pincode}) சரிபார்த்துப் புதுப்பிக்க அனுப்புகிறேன்.`,
      }[language] || "Processing address update."
    );
  }
  if (intent === "SWITCH_TO_PREPAID") {
    return (
      {
        ENGLISH: "Got it! I'm requesting to switch your order to prepaid so the TMS can send your payment link.",
        HINDI: "धन्यवाद! मैं आपके ऑर्डर को प्रीपेड पर स्विच करने का अनुरोध भेज रहा हूँ ताकि पेमेंट लिंक मिल सके।",
        HINGLISH: "Bilkul! Main order ko prepaid mein switch karne ki request bhej raha hoon taaki payment link mil sake.",
        TAMIL: "சரி! ஆன்லைன் பேமெண்ட் இணைப்பைப் பெற ஆர்டரைப் ப்ரீபெய்ட் ஆக மாற்றக் கோரிக்கை அனுப்புகிறேன்.",
      }[language] || "Processing prepaid switch request."
    );
  }
  if (intent === "CUSTOMER_REFUSAL" || intent === "NOT_ORDERED") {
    return (
      {
        ENGLISH: "Understood. I'm recording your request to return (RTO) this shipment.",
        HINDI: "समझ गया। मैं इस ऑर्डर को वापस भेजने (RTO) का अनुरोध दर्ज कर रहा हूँ।",
        HINGLISH: "Samajh gaya. Main is order ko return (RTO) karne ki request record kar raha hoon.",
        TAMIL: "புரிந்தது. இந்த ஆர்டரைத் திருப்பி அனுப்ப (RTO) கோரிக்கையைப் பதிவு செய்கிறேன்.",
      }[language] || "Recording return (RTO) request."
    );
  }
  return getSafeFallback(language);
}

export function buildCustomerResponse(result) {
  return result?.responseText || getSafeFallback(result?.language || "ENGLISH");
}

export function formatVerifiedActionReply(intent, language, executionResult, details = {}) {
  if (executionResult.status === "SUCCEEDED") {
    if (intent === "RESCHEDULE_DELIVERY") {
      return (
        {
          ENGLISH: `Confirmed! Your delivery has been rescheduled for ${details.date} (${details.slot}).`,
          HINDI: `पुष्टि हो गई! आपकी डिलीवरी ${details.date} (${details.slot}) के लिए री-शेड्यूल कर दी गई है।`,
          HINGLISH: `Bilkul! Aapki delivery ${details.date} ke ${details.slot} slot ke liye reschedule ho gayi hai.`,
          TAMIL: `உறுதி செய்யப்பட்டது! உங்கள் டெலிவரி ${details.date} (${details.slot}) அன்று மாற்றப்பட்டுள்ளது.`,
        }[language] || `Confirmed! Your delivery has been rescheduled for ${details.date} (${details.slot}).`
      );
    }
    if (intent === "ADDRESS_UPDATE") {
      return (
        {
          ENGLISH: `Confirmed! Your delivery address has been updated (pincode ${details.pincode}).`,
          HINDI: `पुष्टि हो गई! आपका डिलीवरी पता अपडेट कर दिया गया है (पिनकोड ${details.pincode})।`,
          HINGLISH: `Confirmed! Aapka delivery address update ho gaya hai (pincode ${details.pincode}).`,
          TAMIL: `உறுதி செய்யப்பட்டது! உங்கள் டெலிவரி முகவரி புதுப்பிக்கப்பட்டது (பின்கோடு ${details.pincode}).`,
        }[language] || `Confirmed! Your address has been updated (pincode ${details.pincode}).`
      );
    }
    if (intent === "SWITCH_TO_PREPAID") {
      return (
        {
          ENGLISH: "Confirmed! Your order has been switched to prepaid. You'll receive the payment link shortly.",
          HINDI: "पुष्टि हो गई! आपका ऑर्डर प्रीपेड में बदल दिया गया है। आपको जल्द ही पेमेंट लिंक मिल जाएगा।",
          HINGLISH: "Confirmed! Aapka order prepaid mein switch ho gaya hai. Aapko jaldi payment link mil jayega.",
          TAMIL: "உறுதி செய்யப்பட்டது! உங்கள் ஆர்டர் ப்ரீபெய்ட் ஆக மாற்றப்பட்டுள்ளது. விரைவில் பேமெண்ட் இணைப்பு கிடைக்கும்.",
        }[language] || "Confirmed! Your order has been switched to prepaid."
      );
    }
    if (intent === "CUSTOMER_REFUSAL" || intent === "NOT_ORDERED") {
      return (
        {
          ENGLISH: "Understood. Your shipment has been marked for return (RTO).",
          HINDI: "समझ गया। आपका शिपमेंट वापस (RTO) के लिए दर्ज कर दिया गया है।",
          HINGLISH: "Samajh gaya. Aapka shipment return (RTO) ke liye mark kar diya gaya hai.",
          TAMIL: "புரிந்தது. உங்கள் ஆர்டர் திருப்பி அனுப்ப (RTO) குறிக்கப்பட்டுள்ளது.",
        }[language] || "Your shipment has been marked for return (RTO)."
      );
    }
  }

  if (executionResult.status === "RECONCILIATION_REQUIRED") {
    return (
      {
        ENGLISH: "Your request has been received. We're verifying the delivery update and will confirm shortly.",
        HINDI: "आपका अनुरोध मिल गया है। हम डिलीवरी अपडेट की पुष्टि कर रहे हैं और जल्द ही बताएंगे।",
        HINGLISH: "Aapki request mil gayi hai. Hum delivery update verify kar rahe hain aur jaldi confirm karenge.",
        TAMIL: "உங்கள் கோரிக்கை பெறப்பட்டது. டெலிவரி புதுப்பிப்பைச் சரிபார்த்து விரைவில் உறுதிப்படுத்துவோம்.",
      }[language] || "Your request has been received and is pending verification."
    );
  }

  if (executionResult.code === "PINCODE_NOT_SERVICEABLE") {
    return TEMPLATES.INVALID_PINCODE[language] || TEMPLATES.INVALID_PINCODE.ENGLISH;
  }

  return (
    {
      ENGLISH: "Sorry, we couldn't complete the delivery update right now. Our support team will follow up with you.",
      HINDI: "माफ़ कीजिए, अभी डिलीवरी अपडेट पूरा नहीं हो पाया। हमारी सपोर्ट टीम आपसे संपर्क करेगी।",
      HINGLISH: "Sorry, abhi delivery update complete nahi ho paaya. Hamari support team aapse contact karegi.",
      TAMIL: "மன்னிக்கவும், இப்போது டெலிவரி புதுப்பிப்பை முடிக்க முடியவில்லை. எங்கள் ஆதரவுக் குழு உங்களைத் தொடர்புகொள்ளும்.",
    }[language] || "Sorry, we couldn't complete the update right now. Our support team will assist you."
  );
}
