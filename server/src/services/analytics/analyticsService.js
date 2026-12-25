import defaultPrisma from "../../config/database.js";
import { env } from "../../config/env.js";

export async function getOverviewMetrics(prisma = defaultPrisma) {
  const [
    totalNdrs,
    contactedGroups,
    resolved,
    acceptedRecoveryActions,
    confirmedRescues,
    pendingActions,
    reconciliationRequired,
    humanTakeovers,
    optedOutCount,
    resolvedConvs,
  ] = await Promise.all([
    prisma.shipment.count({ where: { latestNdrReason: { not: null } } }),
    prisma.conversation.groupBy({
      by: ["shipmentId"],
      where: { status: { not: "INITIATED" } },
    }),
    prisma.conversation.count({ where: { status: "RESOLVED" } }),
    prisma.operationalAction.count({
      where: {
        status: "SUCCEEDED",
        actionType: { in: ["RESCHEDULE_DELIVERY", "ADDRESS_UPDATE", "SWITCH_TO_PREPAID"] },
      },
    }),
    // Confirmed rescues MUST come from verified delivered shipment evidence, never accepted reschedules.
    prisma.shipment.count({
      where: {
        latestNdrReason: { not: null },
        shipmentStatus: "DELIVERED",
      },
    }),
    prisma.operationalAction.count({
      where: { status: { in: ["PENDING", "IN_PROGRESS"] } },
    }),
    prisma.operationalAction.count({
      where: { status: "RECONCILIATION_REQUIRED" },
    }),
    prisma.conversation.count({ where: { controlMode: "HUMAN" } }),
    prisma.conversation.count({ where: { status: "OPTED_OUT" } }),
    prisma.conversation.findMany({
      where: { status: "RESOLVED", closedAt: { not: null } },
      select: { startedAt: true, closedAt: true },
      take: 200,
    }),
  ]);

  const contacted = contactedGroups.length;
  let averageResolutionMinutes = null;
  if (resolvedConvs.length > 0) {
    const totalMs = resolvedConvs.reduce(
      (sum, c) => sum + Math.max(0, new Date(c.closedAt).getTime() - new Date(c.startedAt).getTime()),
      0
    );
    averageResolutionMinutes = Number((totalMs / resolvedConvs.length / 60000).toFixed(1));
  }

  return {
    totalNdrs,
    contacted,
    resolved,
    acceptedRecoveryActions,
    confirmedRescues,
    pendingActions,
    reconciliationRequired,
    humanTakeovers,
    optedOutCount,
    contactRate: totalNdrs ? Number(((contacted / totalNdrs) * 100).toFixed(1)) : 0,
    resolutionRate: contacted ? Number(((resolved / contacted) * 100).toFixed(1)) : 0,
    recoveryRate: totalNdrs ? Number(((acceptedRecoveryActions / totalNdrs) * 100).toFixed(1)) : 0,
    averageResolutionMinutes,
  };
}

export async function getNdrBreakdown(prisma = defaultPrisma) {
  const rows = await prisma.shipment.groupBy({
    by: ["latestNdrReason"],
    _count: { id: true },
    where: { latestNdrReason: { not: null } },
    orderBy: { _count: { id: "desc" } },
  });
  return rows.map((r) => ({
    reason: r.latestNdrReason,
    count: r._count.id,
  }));
}

export async function getRecoveryTrends(prisma = defaultPrisma) {
  const [shipments, resolvedConvs, actions] = await Promise.all([
    prisma.shipment.findMany({
      select: { createdAt: true, shipmentStatus: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.conversation.findMany({
      where: { status: "RESOLVED" },
      select: { closedAt: true, startedAt: true },
    }),
    prisma.operationalAction.findMany({
      where: { status: "SUCCEEDED" },
      select: { completedAt: true, createdAt: true },
    }),
  ]);

  const bucket = new Map();
  const ensure = (date) => {
    if (!bucket.has(date)) {
      bucket.set(date, { date, ndrReceived: 0, resolved: 0, actionsSucceeded: 0, confirmedDelivered: 0 });
    }
    return bucket.get(date);
  };

  for (const s of shipments) {
    const key = new Date(s.createdAt).toISOString().slice(0, 10);
    const b = ensure(key);
    b.ndrReceived += 1;
    if (s.shipmentStatus === "DELIVERED") b.confirmedDelivered += 1;
  }
  for (const c of resolvedConvs) {
    const key = new Date(c.closedAt || c.startedAt).toISOString().slice(0, 10);
    ensure(key).resolved += 1;
  }
  for (const a of actions) {
    const key = new Date(a.completedAt || a.createdAt).toISOString().slice(0, 10);
    ensure(key).actionsSucceeded += 1;
  }

  return Array.from(bucket.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export async function getRecentActivity(prisma = defaultPrisma, limit = 15) {
  const events = await prisma.timelineEvent.findMany({
    take: Math.min(50, Math.max(1, limit)),
    orderBy: { createdAt: "desc" },
    include: {
      shipment: {
        select: { awb: true, brand: true, latestNdrReason: true },
      },
    },
  });

  return events.map((ev) => ({
    id: ev.id,
    awb: ev.shipment?.awb ?? null,
    brand: ev.shipment?.brand ?? null,
    eventType: ev.eventType,
    description: ev.description,
    metadata: ev.metadata,
    createdAt: ev.createdAt,
  }));
}

export async function getSystemHealth(prisma = defaultPrisma) {
  let dbStatus = "healthy";
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    dbStatus = "unhealthy";
  }

  const [pendingActions, reconciliationRequired, lastSync] = await Promise.all([
    prisma.operationalAction.count({ where: { status: { in: ["PENDING", "IN_PROGRESS"] } } }),
    prisma.operationalAction.count({ where: { status: "RECONCILIATION_REQUIRED" } }),
    prisma.tmsSyncRun.findFirst({ orderBy: { startedAt: "desc" } }),
  ]);

  return {
    application: { status: "healthy" },
    database: { status: dbStatus },
    tms: {
      status: lastSync?.status === "SUCCEEDED" ? "healthy" : lastSync ? "degraded" : "configured",
      baseUrl: env.TMS_BASE_URL,
      lastSyncAt: lastSync?.finishedAt ?? lastSync?.startedAt ?? null,
    },
    aiProvider: {
      status: env.GEMINI_API_KEY ? "configured" : "hybrid_deterministic",
      model: env.GEMINI_API_KEY ? env.GEMINI_MODEL : "deterministic-multilingual-v1",
    },
    pendingActions,
    reconciliationRequired,
  };
}
