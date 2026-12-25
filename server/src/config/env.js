import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z.string().min(1).default("file:./dev.db"),
  TMS_BASE_URL: z.string().url().default("https://d2fx6o52qv8n2b.cloudfront.net"),
  TMS_API_KEY: z.string().optional().default(""),
  TMS_AUTH_HEADER_NAME: z.string().min(1).default("Authorization"),
  TMS_AUTH_PREFIX: z.string().default("Bearer "),
  ENABLE_EVAL_ENDPOINTS: z
    .string()
    .optional()
    .default("false")
    .transform((v) => v === "true" || v === "1"),
  APP_SECRET: z.string().optional().default("dev-only-change-in-production-32b"),
  GEMINI_API_KEY: z.string().optional().default(""),
  GEMINI_MODEL: z.string().optional().default("gemini-2.0-flash"),
  TWILIO_ACCOUNT_SID: z.string().optional().default(""),
  TWILIO_AUTH_TOKEN: z.string().optional().default(""),
  TWILIO_WHATSAPP_FROM: z.string().optional().default("whatsapp:+14155238886"),
  ENABLE_WHATSAPP_CHANNEL: z
    .string()
    .optional()
    .default("false")
    .transform((v) => v === "true" || v === "1"),
  WHATSAPP_TEST_ALLOWLIST: z.string().optional().default(""),
});

export function loadEnv(source = process.env) {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return parsed.data;
}

export const env = loadEnv();
