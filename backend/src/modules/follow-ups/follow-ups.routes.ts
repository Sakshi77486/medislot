import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth } from "../../middleware/auth.js";
import { HttpError } from "../../middleware/errors.js";

export const followUpsRouter = Router();

followUpsRouter.post("/follow-ups", requireAuth, async (req, res) => {
  const input = z.object({
    appointmentId: z.string().uuid(),
    recommendedFrom: z.string().datetime().optional(),
    recommendedTo: z.string().datetime().optional(),
    instructions: z.string().trim().max(2000).optional(),
  }).parse(req.body);
  const appointment = await prisma.appointment.findUnique({
    where: { id: input.appointmentId },
  });
  if (!appointment) throw new HttpError(404, "Appointment not found.", "NOT_FOUND");
  const followUp = await prisma.followUp.create({
    data: {
      clinicId: appointment.clinicId,
      appointmentId: appointment.id,
      clinicPatientId: appointment.clinicPatientId,
      clinicDoctorId: appointment.clinicDoctorId,
      status: "RECOMMENDED",
      recommendedFrom: input.recommendedFrom ? new Date(input.recommendedFrom) : null,
      recommendedTo: input.recommendedTo ? new Date(input.recommendedTo) : null,
      instructions: input.instructions,
    },
  });
  res.status(201).json(followUp);
});

followUpsRouter.get("/follow-ups", requireAuth, async (req, res) => {
  const patientProfile = req.authUser!.platformRole === "PATIENT"
    ? await prisma.patientProfile.findUnique({ where: { userId: req.authUser!.id } })
    : null;
  const records = await prisma.followUp.findMany({
    where: patientProfile
      ? { patient: { patientProfileId: patientProfile.id } }
      : typeof req.query.clinicId === "string"
        ? { clinicId: String(req.query.clinicId) }
        : {},
    orderBy: { createdAt: "desc" },
  });
  res.json(records);
});

followUpsRouter.patch("/follow-ups/:followUpId/request", requireAuth, async (req, res) => {
  const input = z.object({
    expiresAt: z.string().datetime().optional(),
  }).parse(req.body);
  const followUp = await prisma.followUp.findUnique({
    where: { id: String(req.params.followUpId) },
  });
  if (!followUp) throw new HttpError(404, "Follow-up not found.", "NOT_FOUND");
  const updated = await prisma.followUp.update({
    where: { id: followUp.id },
    data: {
      status: "REQUESTED",
      requestedAt: new Date(),
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
    },
  });
  res.json(updated);
});
