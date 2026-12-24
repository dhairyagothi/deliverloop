import "../config/env.js";
import prisma from "../config/database.js";
import { syncNdrFromTms } from "../services/ingestion/ndrIngestionService.js";
import { logger } from "../utils/logger.js";

const maxPages = Number(process.argv[2] || 2);
const perPage = Number(process.argv[3] || 50);

try {
  logger.info("Starting live TMS NDR sync", { maxPages, perPage });
  const result = await syncNdrFromTms({ status: "open", perPage, maxPages });
  logger.info("Live TMS NDR sync completed", result);
} catch (error) {
  logger.error("Live TMS NDR sync failed", { message: error.message });
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
