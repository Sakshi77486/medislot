import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth } from "../../middleware/auth.js";

export const notificationPreferencesRouter = Router();

notificationPreferencesRouter.get("/notifications/preferences", requireAuth, async (req, res) => {
  const preference = await prisma.notificationPreference.upsert({
    where: { userId: req.authUser!.id },
    update: {},
    create: { userId: req.authUser!.id },
  });
  res.json(preference);
});

notificationPreferencesRouter.patch("/notifications/preferences", requireAuth, async (req, res) => {
  const input = z.object({
    inAppEnabled: z.boolean().optional(),
    emailEnabled: z.boolean().optional(),
    smsEnabled: z.boolean().optional(),
    whatsappEnabled: z.boolean().optional(),
    appointmentAlerts: z.boolean().optional(),
    reminderAlerts: z.boolean().optional(),
    paymentAlerts: z.boolean().optional(),
  }).parse(req.body);
  const preference = await prisma.notificationPreference.upsert({
    where: { userId: req.authUser!.id },
    update: input,
    create: { userId: req.authUser!.id, ...input },
  });
  res.json(preference);
});
