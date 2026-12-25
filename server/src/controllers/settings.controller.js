import prisma from "../config/database.js";

const DEFAULT_SETTINGS = {
  brandName: "DeliverLoop Pilot",
  tone: "FRIENDLY",
  supportedLanguages: ["ENGLISH", "HINDI", "HINGLISH", "TAMIL"],
  allowedActions: ["RESCHEDULE_DELIVERY", "ADDRESS_UPDATE", "SWITCH_TO_PREPAID", "CUSTOMER_REFUSAL"],
  remindersEnabled: true,
  maxReminders: 1,
};

export async function getBrandSettings(_req, res, next) {
  try {
    const existing = await prisma.brandSetting.findFirst({ orderBy: { updatedAt: "desc" } });
    if (!existing) {
      return res.json({ settings: DEFAULT_SETTINGS });
    }
    return res.json({ settings: existing });
  } catch (err) {
    return next(err);
  }
}

export async function saveBrandSettings(req, res, next) {
  try {
    const body = req.body ?? {};
    const brandName = String(body.brandName || DEFAULT_SETTINGS.brandName).trim();
    const tone = body.tone === "FORMAL" ? "FORMAL" : "FRIENDLY";
    const supportedLanguages = Array.isArray(body.supportedLanguages) && body.supportedLanguages.length > 0
      ? body.supportedLanguages
      : DEFAULT_SETTINGS.supportedLanguages;
    const allowedActions = Array.isArray(body.allowedActions)
      ? body.allowedActions
      : DEFAULT_SETTINGS.allowedActions;
    const remindersEnabled = body.remindersEnabled !== false;

    const saved = await prisma.brandSetting.upsert({
      where: { brandName },
      update: {
        tone,
        supportedLanguages,
        allowedActions,
        remindersEnabled,
        maxReminders: 1, // Fixed at 1 per challenge policy
      },
      create: {
        brandName,
        tone,
        supportedLanguages,
        allowedActions,
        remindersEnabled,
        maxReminders: 1,
      },
    });

    return res.json({ settings: saved });
  } catch (err) {
    return next(err);
  }
}
