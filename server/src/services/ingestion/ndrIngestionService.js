import defaultPrisma from "../../config/database.js";
import { normalizeNdr } from "./ndrNormalizer.js";
import { fetchAllPages } from "../tms/pagination.js";
import { fetchNdrPage } from "../tms/shipmentService.js";
import { logger } from "../../utils/logger.js";

/**
 * Upsert a single normalized NDR record and deduplicate its NdrEvent row.
 * Returns { shipment, eventCreated }.
 */
export async function saveNdrRecord(record, prisma = defaultPrisma) {
  return prisma.$transaction(async (tx) => {
    const shipment = await tx.shipment.upsert({
      where: { awb: record.awb },
      update: {
        brand: record.brand ?? undefined,
        shipmentStatus: record.shipmentStatus ?? undefined,
        latestNdrReason: record.reason,
        courierRemark: record.courierRemark ?? undefined,
        attemptNo: record.attemptNo ?? undefined,
        paymentMode: record.paymentMode ?? undefined,
        codAmount: record.codAmount ?? undefined,
        preferredLanguage: record.preferredLanguage ?? undefined,
        customerPhoneHash: record.customerPhoneHash ?? undefined,
        city: record.city ?? undefined,
        pincode: record.pincode ?? undefined,
      },
      create: {
        awb: record.awb,
        brand: record.brand,
        shipmentStatus: record.shipmentStatus,
        latestNdrReason: record.reason,
        courierRemark: record.courierRemark,
        attemptNo: record.attemptNo,
        paymentMode: record.paymentMode,
        codAmount: record.codAmount,
        preferredLanguage: record.preferredLanguage,
        customerPhoneHash: record.customerPhoneHash ?? null,
        city: record.city,
        pincode: record.pincode,
      },
    });

    const existingEvent = await tx.ndrEvent.findUnique({
      where: {
        shipmentId_sourceEventKey: {
          shipmentId: shipment.id,
          sourceEventKey: record.sourceEventKey,
        },
      },
    });

    if (existingEvent) {
      return { shipment, eventCreated: false };
    }

    await tx.ndrEvent.create({
      data: {
        shipmentId: shipment.id,
        sourceEventKey: record.sourceEventKey,
        ndrId: record.ndrId,
        reason: record.reason,
        courierRemark: record.courierRemark,
        attemptNo: record.attemptNo,
        eventAt: record.eventAt,
        safePayload: record.safePayload,
      },
    });

    return { shipment, eventCreated: true };
  });
}

/**
 * Ingest an array of raw TMS NDR records, deduplicating shipments and events.
 * Does NOT hold a single long DB transaction across network calls.
 */
export async function ingestRawNdrBatch(rawRecords, prisma = defaultPrisma) {
  let saved = 0;
  let skipped = 0;

  for (const raw of rawRecords) {
    const normalized = normalizeNdr(raw);
    const { eventCreated } = await saveNdrRecord(normalized, prisma);
    if (eventCreated) {
      saved += 1;
    } else {
      skipped += 1;
    }
  }

  return { received: rawRecords.length, saved, skipped };
}

/**
 * Run a full paginated NDR sync from the TMS sandbox into the database.
 */
export async function syncNdrFromTms({
  status = "open",
  perPage = 50,
  maxPages = 50,
  prisma = defaultPrisma,
  fetchPageFn = (page) => fetchNdrPage({ status, page, perPage }),
} = {}) {
  const syncRun = await prisma.tmsSyncRun.create({
    data: { status: "RUNNING" },
  });

  let pagesFetched = 0;
  let recordsReceived = 0;
  let recordsSaved = 0;
  let recordsSkipped = 0;

  try {
    await fetchAllPages(fetchPageFn, {
      startPage: 1,
      maxPages,
      stopAtMaxPages: true,
      onPage: async ({ pageToken, items }) => {
        pagesFetched += 1;
        const result = await ingestRawNdrBatch(items, prisma);
        recordsReceived += result.received;
        recordsSaved += result.saved;
        recordsSkipped += result.skipped;
        logger.info("Ingested NDR page", {
          page: pageToken,
          received: result.received,
          saved: result.saved,
          skipped: result.skipped,
        });
      },
    });

    const completed = await prisma.tmsSyncRun.update({
      where: { id: syncRun.id },
      data: {
        status: "SUCCEEDED",
        pagesFetched,
        recordsReceived,
        recordsSaved,
        recordsSkipped,
        finishedAt: new Date(),
      },
    });
    return completed;
  } catch (error) {
    await prisma.tmsSyncRun.update({
      where: { id: syncRun.id },
      data: {
        status: "FAILED",
        pagesFetched,
        recordsReceived,
        recordsSaved,
        recordsSkipped,
        errorSummary: error?.message ?? String(error),
        finishedAt: new Date(),
      },
    });
    throw error;
  }
}
