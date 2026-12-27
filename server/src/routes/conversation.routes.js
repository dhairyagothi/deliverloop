import { Router } from "express";
import {
  listConversations,
  getConversation,
  startConversation,
  postConversationMessage,
} from "../controllers/conversation.controller.js";
import { postQuickReply } from "../controllers/quickReply.controller.js";
import {
  getTakeoverStatus,
  takeoverConversation,
  releaseConversation,
  sendOperatorMessage,
} from "../controllers/takeover.controller.js";

const router = Router();

router.get("/conversations", listConversations);
router.post("/conversations", startConversation);
router.get("/conversations/:id", getConversation);
router.post("/conversations/:id/quick-replies", postQuickReply);
router.post("/conversations/:id/messages", postConversationMessage);
router.get("/conversations/:id/takeover", getTakeoverStatus);
router.post("/conversations/:id/takeover", takeoverConversation);
router.post("/conversations/:id/release", releaseConversation);
router.post("/conversations/:id/operator-messages", sendOperatorMessage);

export default router;
