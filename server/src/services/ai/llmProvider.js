import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";

/**
 * Provider-agnostic LLM adapter.
 * When GEMINI_API_KEY is configured, calls Gemini's REST generateContent API with JSON mode.
 * Returns null when no API key is configured or if the provider fails, allowing the
 * caller to use the deterministic multilingual fallback cleanly.
 */
export async function generateStructuredResponse({
  systemPrompt,
  userMessage,
  responseSchema,
  fetchImpl = fetch,
}) {
  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.GEMINI_MODEL
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const response = await fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userMessage }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!response.ok) {
      logger.warn("LLM provider returned non-OK status", { status: response.status });
      return null;
    }

    const payload = await response.json();
    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;

    const parsed = JSON.parse(rawText);
    const validated = responseSchema.safeParse(parsed);
    if (!validated.success) {
      logger.warn("LLM structured output failed schema validation", {
        issues: validated.error.issues.map((i) => i.path.join(".")),
      });
      return null;
    }
    return validated.data;
  } catch (error) {
    logger.warn("LLM provider call failed; falling back to deterministic engine", {
      message: error?.message ?? String(error),
    });
    return null;
  }
}
