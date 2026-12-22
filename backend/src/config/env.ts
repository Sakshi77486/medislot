import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1).optional(),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  SESSION_COOKIE_NAME: z.string().default("medislot_session"),
  SESSION_SECRET: z.string().min(32).default("development-only-session-secret-change-me"),
  PRIVATE_STORAGE_DIR: z.string().default("private-uploads"),
  MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(10 * 1024 * 1024),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  FROM_EMAIL: z.preprocess(
    (value) => value === "" ? undefined : value,
    z.string().email().optional()
  ),
  SMS_PROVIDER: z.enum(["NONE", "TWILIO", "GENERIC"]).default("NONE"),
  SMS_PROVIDER_API_KEY: z.string().optional(),
  SMS_PROVIDER_FROM: z.string().optional(),
  WHATSAPP_PROVIDER: z.enum(["NONE", "META", "GENERIC"]).default("NONE"),
  WHATSAPP_PROVIDER_API_KEY: z.string().optional(),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
});

const parsed = envSchema.parse(process.env);
if (!parsed.DATABASE_URL) {
  throw new Error("DATABASE_URL must be configured.");
}

if (
  parsed.NODE_ENV === "production" &&
  parsed.SESSION_SECRET === "development-only-session-secret-change-me"
) {
  throw new Error("SESSION_SECRET must be configured for production.");
}

export const env = { ...parsed, DATABASE_URL: parsed.DATABASE_URL };
