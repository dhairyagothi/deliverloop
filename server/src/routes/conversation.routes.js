import { Router } from "express";
import {
  listConversations,
  getConversation,
  startConversation,
  postConversationMessage,
} from "../controllers/conversation.controller.js";

const router = Router();

router.get("/conversations", listConversations);
router.post("/conversations", startConversation);
router.get("/conversations/:id", getConversation);
router.post("/conversations/:id/messages", postConversationMessage);

export default router;
