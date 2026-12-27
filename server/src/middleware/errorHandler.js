import { logger } from "../utils/logger.js";
import { TmsError } from "../services/tms/tmsClient.js";

export function errorHandler(err, req, res, _next) {
  if (err instanceof TmsError) {
    logger.error("TMS upstream error", {
      method: req.method,
      path: req.path,
      status: err.status,
      message: err.message,
    });
    const statusCode = err.status >= 400 && err.status < 600 ? err.status : 502;
    return res.status(statusCode).json({
      error: "TMS request failed",
      status: err.status,
    });
  }

  const statusCode = Number.isInteger(err?.status) && err.status >= 400 && err.status < 600
    ? err.status
    : 500;

  logger.error("Unhandled application error", {
    method: req.method,
    path: req.path,
    status: statusCode,
    message: err?.message ?? String(err),
    ...(err?.cause
      ? {
          causeName: err.cause.name,
          causeCode: err.cause.code,
          causeMessage: err.cause.message,
        }
      : {}),
  });
  return res.status(statusCode).json({
    error: statusCode < 500 ? err.message : "Internal server error",
  });
}
