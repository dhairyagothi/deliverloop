import { Router } from "express";
import {
  listShipments,
  getShipment,
  getPincodeStatus,
  triggerSync,
  listSyncRuns,
  getShipmentTimelineByAwb,
  getShipmentActionsByAwb,
} from "../controllers/shipment.controller.js";

const router = Router();

router.get("/shipments", listShipments);
router.get("/shipments/:awb", getShipment);
router.get("/shipments/:awb/timeline", getShipmentTimelineByAwb);
router.get("/shipments/:awb/actions", getShipmentActionsByAwb);
router.get("/pincodes/:pincode", getPincodeStatus);
router.post("/sync/ndr", triggerSync);
router.get("/sync/runs", listSyncRuns);

export default router;
