import defaultPrisma from "../config/database.js";
import { appendTimelineEvent } from "../services/timeline/timelineService.js";
import { isCustomerOptedOut } from "../services/security/optOutService.js";

const REMINDER_MESSAGES = {
  ENGLISH:
    "Just checking in regarding your delivery. Would you like us to arrange another delivery attempt, update the address, or switch to online payment?",
  HINDI:
    "आपकी डिलीवरी के बारे में एक बार फिर पूछ रहे हैं। क्या हम दूसरा डिलीवरी प्रयास करें, पता अपडेट करें, या ऑनलाइन भुगतान लिंक भेजें?",
  HINGLISH:
    "Aapki delivery ke baare mein follow-up kar rahe hain. Kya hum dobara delivery schedule karein, address update karein, ya online payment link bhejein?",
  TAMIL:
    "உங்கள் டெலிவரி குறித்து நினைவூட்டுகிறோம். மீண்டும் டெலிவரி திட்டமிடலாமா, முகவரியைப் புதுப்பிக்கலாமா, அல்லது ஆன்லைனில் செலுத்தலாமா?",
};

/**
 * Sends at most ONE reminder per eligible unanswered conversation.
 * Uses an atomic updateMany claim so concurrent workers can never send a second reminder.
 */
export async function runReminderSweep({ prisma = defaultPrisma, now = new Date() } = {}) {
  const eligible = await prisma.conversation.findMany({
    where: {
      status: { in: ["ACTIVE", "WAITING_FOR_CUSTOMER"] },
      controlMode: "AI",
      reminderCount: 0,
      reminderSentAt: null,
      reminderDueAt: { lte: now },
    },
    include: { shipment: true },
    take: 50,
  });

  let sent = 0;
  let skipped = 0;

  for (const conv of eligible) {
    // Re-check customer-level opt-out before sending anything.
    if (await isCustomerOptedOut(conv.shipment, prisma)) {
      await prisma.conversation.update({
        where: { id: conv.id },
        data: { status: "OPTED_OUT", reminderDueAt: null, closedAt: now },
      });
      skipped += 1;
      continue;
    }

    // Atomic single-reminder claim
    const claimed = await prisma.conversation.updateMany({
      where: {
        id: conv.id,
        controlMode: "AI",
        reminderCount: 0,
        reminderSentAt: null,
        status: { in: ["ACTIVE", "WAITING_FOR_CUSTOMER"] },
      },
      data: {
        reminderCount: 1,
        reminderSentAt: now,
        reminderDueAt: null,
      },
    });

    if (claimed.count === 0) {
      skipped += 1;
      continue;
    }

    const lang = conv.language || "ENGLISH";
    const text = REMINDER_MESSAGES[lang] || REMINDER_MESSAGES.ENGLISH;

    await prisma.message.create({
      data: {
        conversationId: conv.id,
        sender: "AGENT",
        text,
        detectedLanguage: lang,
      },
    });

    await appendTimelineEvent({
      shipmentId: conv.shipmentId,
      eventType: "REMINDER_SENT",
      metadata: { conversationId: conv.id, language: lang },
      prisma,
    });

    sent += 1;
  }

  return { checked: eligible.length, sent, skipped };
}
