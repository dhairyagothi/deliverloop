import express from "express";
import cors from "cors";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import shipmentRoutes from "./routes/shipment.routes.js";
import conversationRoutes from "./routes/conversation.routes.js";
import evalRoutes from "./routes/eval.routes.js";
import analyticsRoutes from "./routes/analytics.routes.js";
import webhookRoutes from "./routes/webhook.routes.js";
import whatsappWebhook from "./channels/whatsapp/whatsappWebhook.js";
import { getBrandSettings, saveBrandSettings } from "./controllers/settings.controller.js";
import { errorHandler } from "./middleware/errorHandler.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(cors());
app.use(express.urlencoded({ extended: false }));
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "deliverloop-api",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/eval", evalRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/webhooks", webhookRoutes);
app.use("/api/channels/twilio", whatsappWebhook);
app.get("/api/settings", getBrandSettings);
app.put("/api/settings", saveBrandSettings);
app.use("/api", conversationRoutes);
app.use("/api", shipmentRoutes);

// Serve built React frontend in production if client/dist exists (single-URL deploy)
const clientDist = path.resolve(__dirname, "../../client/dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api\/|\/health$).*/, (_req, res) => {
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

app.use(errorHandler);

export default app;
