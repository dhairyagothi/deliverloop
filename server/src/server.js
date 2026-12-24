import { env } from "./config/env.js";
import app from "./app.js";
import { logger } from "./utils/logger.js";

app.listen(env.PORT, () => {
  logger.info("DeliverLoop backend started", {
    port: env.PORT,
    env: env.NODE_ENV,
    tmsBaseUrl: env.TMS_BASE_URL,
    evalEnabled: env.ENABLE_EVAL_ENDPOINTS,
  });
});
