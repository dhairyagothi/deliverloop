import { env } from "../config/env.js";
import {
  syncShipmentNdrByAwb,
  createRecoveryConversation,
} from "../services/conversation/conversationService.js";
import { processCustomerMessage } from "../services/agent/agentOrchestrator.js";

/**
 * Exact evaluator contract:
 *   POST /api/eval/conversations
 *   Body:     { awb, tms_api_key }
 *   Response: { conversation_id, messages: [{ text }] }
 */
export async function startEvaluationConversation(req, res, next) {
  try {
    if (!env.ENABLE_EVAL_ENDPOINTS) {
      return res.status(404).json({ error: "Not found" });
    }

    const { awb, tms_api_key } = req.body ?? {};
    if (!awb || typeof awb !== "string" || !awb.trim()) {
      return res.status(400).json({ error: "awb is required" });
    }
    if (!tms_api_key || typeof tms_api_key !== "string" || !tms_api_key.trim()) {
      return res.status(400).json({ error: "tms_api_key is required" });
    }

    const shipment = await syncShipmentNdrByAwb({
      awb: awb.trim(),
      apiKey: tms_api_key.trim(),
    });

    const result = await createRecoveryConversation({
      shipment,
      apiKey: tms_api_key.trim(),
    });

    return res.status(200).json({
      conversation_id: result.conversationId,
      messages: result.messages,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Exact evaluator contract:
 *   POST /api/eval/conversations/:id/messages
 *   Body:     { text }
 *   Response: { messages: [{ text }] }
 */
export async function receiveEvaluationMessage(req, res, next) {
  try {
    if (!env.ENABLE_EVAL_ENDPOINTS) {
      return res.status(404).json({ error: "Not found" });
    }

    const { id } = req.params;
    const { text } = req.body ?? {};

    if (!text || typeof text !== "string" || !text.trim()) {
      return res.status(400).json({ error: "A valid text message is required" });
    }

    const result = await processCustomerMessage(id, text.trim());

    return res.status(200).json({
      messages: result.messages,
    });
  } catch (error) {
    return next(error);
  }
}
