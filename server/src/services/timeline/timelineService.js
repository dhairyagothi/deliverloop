import defaultPrisma from "../../config/database.js";

export async function appendTimelineEvent({
  shipmentId,
  eventType,
  description = null,
  metadata = {},
  prisma = defaultPrisma,
}) {
  return prisma.timelineEvent.create({
    data: {
      shipmentId,
      eventType,
      description,
      metadata,
    },
  });
}

export async function getShipmentTimeline(shipmentId, prisma = defaultPrisma) {
  return prisma.timelineEvent.findMany({
    where: { shipmentId },
    orderBy: { createdAt: "asc" },
  });
}
