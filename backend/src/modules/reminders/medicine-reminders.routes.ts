import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth } from "../../middleware/auth.js";
import { HttpError } from "../../middleware/errors.js";

export const medicineRemindersRouter = Router();

medicineRemindersRouter.get("/medicine-reminders", requireAuth, async (req, res) => {
  const profile = await prisma.patientProfile.findUnique({
    where: { userId: req.authUser!.id },
  });
  if (!profile) return res.json([]);
  const reminders = await prisma.medicineReminder.findMany({
    where: { patientProfileId: profile.id, isActive: true },
    orderBy: { startDate: "asc" },
  });
  res.json(reminders);
});

medicineRemindersRouter.post("/medicine-reminders", requireAuth, async (req, res) => {
  const input = z.object({
    medicineName: z.string().trim().min(1).max(200),
    schedule: z.array(z.string().regex(/^\d{2}:\d{2}$/)).min(1).max(12),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    beforeFood: z.boolean().optional(),
    instructions: z.string().trim().max(500).optional(),
  }).parse(req.body);
  const profile = await prisma.patientProfile.findUnique({
    where: { userId: req.authUser!.id },
  });
  if (!profile) throw new HttpError(400, "Patient profile is required.", "PATIENT_PROFILE_REQUIRED");
  if (input.endDate < input.startDate) {
    throw new HttpError(400, "End date cannot be before start date.", "VALIDATION_ERROR");
  }
  const reminder = await prisma.medicineReminder.create({
    data: {
      patientProfileId: profile.id,
      medicineName: input.medicineName,
      schedule: input.schedule,
      startDate: new Date(`${input.startDate}T00:00:00Z`),
      endDate: new Date(`${input.endDate}T00:00:00Z`),
      beforeFood: input.beforeFood ?? false,
      instructions: input.instructions,
    },
  });
  res.status(201).json(reminder);
});

medicineRemindersRouter.patch("/medicine-reminders/:reminderId", requireAuth, async (req, res) => {
  const input = z.object({
    isActive: z.boolean(),
  }).parse(req.body);
  const profile = await prisma.patientProfile.findUnique({
    where: { userId: req.authUser!.id },
  });
  const reminder = await prisma.medicineReminder.findUnique({
    where: { id: String(req.params.reminderId) },
  });
  if (!reminder || reminder.patientProfileId !== profile?.id) {
    throw new HttpError(404, "Medicine reminder not found.", "NOT_FOUND");
  }
  const updated = await prisma.medicineReminder.update({
    where: { id: reminder.id },
    data: { isActive: input.isActive },
  });
  res.json(updated);
});
