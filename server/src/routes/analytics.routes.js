import { Router } from "express";
import {
  overview,
  ndrBreakdown,
  recoveryTrends,
  recentActivity,
  systemHealth,
} from "../controllers/analytics.controller.js";

const router = Router();

router.get("/overview", overview);
router.get("/ndr-breakdown", ndrBreakdown);
router.get("/recovery-trends", recoveryTrends);
router.get("/recent-activity", recentActivity);
router.get("/system-health", systemHealth);

export default router;
