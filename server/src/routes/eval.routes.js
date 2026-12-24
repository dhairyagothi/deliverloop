import { Router } from "express";
import {
  startEvaluationConversation,
  receiveEvaluationMessage,
} from "../controllers/eval.controller.js";

const router = Router();

router.post("/conversations", startEvaluationConversation);
router.post("/conversations/:id/messages", receiveEvaluationMessage);

export default router;
