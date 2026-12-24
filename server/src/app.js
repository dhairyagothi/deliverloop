import express from "express";
import cors from "cors";
import shipmentRoutes from "./routes/shipment.routes.js";
import conversationRoutes from "./routes/conversation.routes.js";
import evalRoutes from "./routes/eval.routes.js";
import { errorHandler } from "./middleware/errorHandler.js";

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "deliverloop-api",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/eval", evalRoutes);
app.use("/api", conversationRoutes);
app.use("/api", shipmentRoutes);

app.use(errorHandler);

export default app;
