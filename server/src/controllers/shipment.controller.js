import prisma from "../config/database.js";
import { fetchShipmentByAwb, checkPincodeServiceability } from "../services/tms/shipmentService.js";
import { syncNdrFromTms } from "../services/ingestion/ndrIngestionService.js";

export async function listShipments(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const where = {};
    if (req.query.reason) where.latestNdrReason = String(req.query.reason);
    if (req.query.brand) where.brand = String(req.query.brand);
    if (req.query.status) where.shipmentStatus = String(req.query.status);
    if (req.query.paymentMode) where.paymentMode = String(req.query.paymentMode);
    if (req.query.q) {
      where.awb = { contains: String(req.query.q) };
    }

    const [items, total] = await Promise.all([
      prisma.shipment.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip,
        take: limit,
        include: {
          _count: { select: { ndrEvents: true } },
          conversations: {
            orderBy: { startedAt: "desc" },
            take: 1,
            select: { id: true, status: true, controlMode: true, language: true },
          },
          operationalActions: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { actionType: true, status: true },
          },
        },
      }),
      prisma.shipment.count({ where }),
    ]);

    res.json({
      data: items,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    next(err);
  }
}

export async function getShipment(req, res, next) {
  try {
    const { awb } = req.params;
    const shipment = await prisma.shipment.findUnique({
      where: { awb },
      include: {
        ndrEvents: { orderBy: { eventAt: "desc" } },
        timelineEvents: { orderBy: { createdAt: "asc" } },
        operationalActions: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            conversationId: true,
            actionType: true,
            status: true,
            idempotencyKey: true,
            requestSummary: true,
            responseSummary: true,
            retryCount: true,
            lastError: true,
            createdAt: true,
            updatedAt: true,
            completedAt: true,
          },
        },
      },
    });

    if (!shipment) {
      return res.status(404).json({ error: `Shipment ${awb} not found` });
    }

    let tmsState = null;
    if (req.query.live === "true") {
      tmsState = await fetchShipmentByAwb(awb);
    }

    return res.json({ shipment, ...(tmsState ? { tmsState } : {}) });
  } catch (err) {
    return next(err);
  }
}

export async function getPincodeStatus(req, res, next) {
  try {
    const { pincode } = req.params;
    if (!/^\d{6}$/.test(pincode)) {
      return res.status(400).json({ error: "Pincode must be a 6-digit number", valid: false, serviceable: false });
    }
    const result = await checkPincodeServiceability(pincode);
    return res.json(result);
  } catch (err) {
    return next(err);
  }
}

export async function triggerSync(req, res, next) {
  try {
    const maxPages = Math.min(40, Math.max(1, Number(req.body?.maxPages) || 1));
    const perPage = Math.min(50, Math.max(1, Number(req.body?.perPage) || 50));
    const status = req.body?.status === "closed" ? "closed" : "open";

    const run = await syncNdrFromTms({ status, perPage, maxPages });
    return res.json(run);
  } catch (err) {
    return next(err);
  }
}

export async function listSyncRuns(req, res, next) {
  try {
    const runs = await prisma.tmsSyncRun.findMany({
      orderBy: { startedAt: "desc" },
      take: 20,
    });
    res.json({ data: runs });
  } catch (err) {
    next(err);
  }
}

export async function getShipmentTimelineByAwb(req, res, next) {
  try {
    const { awb } = req.params;
    const shipment = await prisma.shipment.findUnique({ where: { awb }, select: { id: true } });
    if (!shipment) return res.status(404).json({ error: `Shipment ${awb} not found` });
    const events = await prisma.timelineEvent.findMany({
      where: { shipmentId: shipment.id },
      orderBy: { createdAt: "asc" },
    });
    return res.json({ data: events });
  } catch (err) {
    return next(err);
  }
}

export async function getShipmentActionsByAwb(req, res, next) {
  try {
    const { awb } = req.params;
    const shipment = await prisma.shipment.findUnique({ where: { awb }, select: { id: true } });
    if (!shipment) return res.status(404).json({ error: `Shipment ${awb} not found` });
    const actions = await prisma.operationalAction.findMany({
      where: { shipmentId: shipment.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        conversationId: true,
        actionType: true,
        status: true,
        idempotencyKey: true,
        requestSummary: true,
        responseSummary: true,
        retryCount: true,
        lastError: true,
        createdAt: true,
        updatedAt: true,
        completedAt: true,
      },
    });
    return res.json({ data: actions });
  } catch (err) {
    return next(err);
  }
}
