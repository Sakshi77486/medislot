import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import { env } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { clinicsRouter } from "./modules/clinics/clinics.routes.js";
import { doctorsRouter } from "./modules/doctors/doctors.routes.js";
import { appointmentsRouter } from "./modules/appointments/appointments.routes.js";
import { patientsRouter } from "./modules/patients/patients.routes.js";
import { queueRouter } from "./modules/queue/queue.routes.js";
import { clinicalRouter } from "./modules/clinical/clinical.routes.js";
import { billingRouter } from "./modules/billing/billing.routes.js";
import { subscriptionsRouter } from "./modules/subscriptions/subscriptions.routes.js";
import { notificationsRouter } from "./modules/notifications/notifications.routes.js";
import { analyticsRouter } from "./modules/analytics/analytics.routes.js";
import { followUpsRouter } from "./modules/follow-ups/follow-ups.routes.js";
import { notificationPreferencesRouter } from "./modules/notifications/notification-preferences.routes.js";
import { medicineRemindersRouter } from "./modules/reminders/medicine-reminders.routes.js";
import { supportRouter } from "./modules/support/support.routes.js";
import { documentsRouter } from "./modules/documents/documents.routes.js";
import { csrfProtection } from "./middleware/security.js";
import { errorHandler, notFoundHandler } from "./middleware/errors.js";

export const app = express();

app.set("trust proxy", env.NODE_ENV === "production" ? 1 : false);
app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
  })
);
app.use(express.json({
  limit: "1mb",
  verify: (req: express.Request & { rawBody?: Buffer }, _res, buffer) => {
    req.rawBody = Buffer.from(buffer);
  },
}));
app.use(cookieParser());

app.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ success: true, status: "ok", database: "connected" });
  } catch {
    res.status(503).json({
      success: false,
      status: "degraded",
      database: "unavailable",
      code: "DATABASE_UNAVAILABLE",
    });
  }
});

app.get("/api/v1/integrations/status", (_req, res) => {
  res.json({
    razorpay: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET),
    razorpayWebhook: Boolean(env.RAZORPAY_WEBHOOK_SECRET),
    smtp: Boolean(env.SMTP_HOST && env.SMTP_PORT && env.FROM_EMAIL),
    sms: env.SMS_PROVIDER !== "NONE" &&
      Boolean(env.SMS_PROVIDER_API_KEY),
    whatsapp: env.WHATSAPP_PROVIDER !== "NONE" &&
      Boolean(env.WHATSAPP_PROVIDER_API_KEY),
    privateStorage: env.PRIVATE_STORAGE_DIR.length > 0,
  });
});

app.use(csrfProtection);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

app.use("/api/v1/auth", authLimiter, authRouter);

app.use("/api/v1", clinicsRouter);
app.use("/api/v1", doctorsRouter);
app.use("/api/v1", appointmentsRouter);
app.use("/api/v1", patientsRouter);
app.use("/api/v1", queueRouter);
app.use("/api/v1", clinicalRouter);
app.use("/api/v1", billingRouter);
app.use("/api/v1", subscriptionsRouter);
app.use("/api/v1", notificationsRouter);
app.use("/api/v1", analyticsRouter);
app.use("/api/v1", followUpsRouter);
app.use("/api/v1", notificationPreferencesRouter);
app.use("/api/v1", medicineRemindersRouter);
app.use("/api/v1", supportRouter);
app.use("/api/v1", documentsRouter);

app.use(notFoundHandler);
app.use(errorHandler);