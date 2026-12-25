import { Router } from "express";
import { normalizeNdr } from "../services/ingestion/ndrNormalizer.js";
import { saveNdrRecord } from "../services/ingestion/ndrIngestionService.js";
import { appendTimelineEvent } from "../services/timeline/timelineService.js";
import { logger } from "../utils/logger.js";

const router = Router();

/**
 * Receives `ndr.created` webhook events registered via POST /v1/webhooks.
 * Deduplicates by deterministic sourceEventKey and logs NDR_RECEIVED on timeline.
 */
router.post("/tms", async (req, res, next) => {
  try {
    const body = req.body ?? {};
    const payload = body.data ?? body.ndr ?? body;

    if (!payload?.awb || !payload?.reason_code) {
      return res.status(400).json({ error: "Invalid NDR webhook payload: awb and reason_code required" });
    }

    const normalized = normalizeNdr(payload);
    const { shipment, eventCreated } = await saveNdrRecord(normalized);

    if (eventCreated) {
      await appendTimelineEvent({
        shipmentId: shipment.id,
        eventType: "NDR_RECEIVED",
        metadata: { source: "TMS_WEBHOOK", reason: normalized.reason },
      });
    }

    logger.info("Processed TMS webhook", {
      awb: normalized.awb,
      eventCreated,
    });

    return res.status(200).json({ ok: true, awb: shipment.awb, deduplicated: !eventCreated });
  } catch (err) {
    return next(err);
  }
});

export default router;
