import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireClinicRoles } from "../../middleware/auth.js";
import { HttpError } from "../../middleware/errors.js";

export const queueRouter = Router();

queueRouter.get(
  "/clinics/:clinicId/queue",
  requireAuth,
  requireClinicRoles("CLINIC_OWNER", "DOCTOR", "RECEPTIONIST"),
  async (req, res) => {
    const entries = await prisma.queueEntry.findMany({
      where: { clinicId: String(req.params.clinicId), queueDate: { gte: new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`) } },
      orderBy: { queueNumber: "asc" },
    });
    const serialized = await Promise.all(entries.map(async (entry) => {
      const appointment = entry.appointmentId
        ? await prisma.appointment.findUnique({
            where: { clinicId_id: { clinicId: entry.clinicId, id: entry.appointmentId } },
            include: {
              doctor: { include: { doctor: { include: { user: true } } } },
              patient: { include: { patient: { include: { user: true } } } },
            },
          })
        : null;
      return {
        id: entry.id,
        queueNumber: entry.queueNumber,
        tokenCode: `T-${String(entry.queueNumber).padStart(3, "0")}`,
        clinicId: entry.clinicId,
        appointmentId: entry.appointmentId ?? undefined,
        doctorId: appointment?.clinicDoctorId ?? "",
        doctorName: appointment?.doctor.doctor.user.name ?? "",
        patientId: appointment?.clinicPatientId ?? "",
        patientName: appointment?.patient.patient.user.name ?? "",
        patientNumber: appointment?.patient.patientNumber ?? "",
        checkInTime: (entry.checkedInAt ?? entry.createdAt).toISOString(),
        status: entry.status,
        isWalkIn: Boolean(appointment?.isWalkIn),
        isDemoData: false,
      };
    }));
    res.json(serialized);
  }
);

queueRouter.post(
  "/clinics/:clinicId/queue",
  requireAuth,
  requireClinicRoles("CLINIC_OWNER", "RECEPTIONIST"),
  async (req, res) => {
    const input = z.object({
      clinicId: z.string().uuid(),
      patientId: z.string().uuid(),
      doctorId: z.string().uuid().optional(),
      notes: z.string().trim().max(500).optional(),
    }).parse(req.body);
    if (input.clinicId !== String(req.params.clinicId)) {
      throw new HttpError(400, "Clinic mismatch.", "CLINIC_MISMATCH");
    }
    const date = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
    const entry = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        SELECT pg_advisory_xact_lock(hashtext(${input.clinicId}))
      `;
      const latest = await tx.queueEntry.aggregate({
        where: { clinicId: input.clinicId, queueDate: date },
        _max: { queueNumber: true },
      });
      return tx.queueEntry.create({
        data: {
          clinicId: input.clinicId,
          queueDate: date,
          queueNumber: (latest._max.queueNumber ?? 0) + 1,
          status: "WAITING",
          checkedInAt: new Date(),
        },
      });
    });
    res.status(201).json({
      id: entry.id,
      queueNumber: entry.queueNumber,
      tokenCode: `T-${String(entry.queueNumber).padStart(3, "0")}`,
      clinicId: entry.clinicId,
      doctorId: input.doctorId ?? "",
      patientId: input.patientId,
      checkInTime: (entry.checkedInAt ?? entry.createdAt).toISOString(),
      status: "WAITING",
      isWalkIn: true,
      isDemoData: false,
    });
  }
);

queueRouter.patch("/clinics/:clinicId/queue/pause", requireAuth, requireClinicRoles("CLINIC_OWNER", "RECEPTIONIST"), async (req, res) => {
  await prisma.clinic.update({
    where: { id: String(req.params.clinicId) },
    data: { queuePaused: true },
  });
  res.json({ success: true, paused: true });
});

queueRouter.patch("/clinics/:clinicId/queue/resume", requireAuth, requireClinicRoles("CLINIC_OWNER", "RECEPTIONIST"), async (req, res) => {
  await prisma.clinic.update({
    where: { id: String(req.params.clinicId) },
    data: { queuePaused: false },
  });
  res.json({ success: true, paused: false });
});

queueRouter.patch("/clinics/:clinicId/queue/running-late", requireAuth, requireClinicRoles("CLINIC_OWNER", "DOCTOR", "RECEPTIONIST"), async (req, res) => {
  const input = z.object({
    minutes: z.number().int().min(0).max(240),
  }).parse(req.body);
  await prisma.queueEntry.updateMany({
    where: { clinicId: String(req.params.clinicId), status: { in: ["WAITING", "CALLED"] } },
    data: { doctorRunningLateMinutes: input.minutes },
  });
  res.json({ success: true, doctorRunningLateMinutes: input.minutes });
});

queueRouter.patch("/queue/:queueId/status", requireAuth, async (req, res) => {
  const { status } = z.object({
    status: z.enum(["WAITING", "CALLED", "IN_CONSULTATION", "COMPLETED", "SKIPPED", "CANCELLED"]),
  }).parse(req.body);
  const entry = await prisma.queueEntry.findUnique({ where: { id: String(req.params.queueId) } });
  if (!entry) throw new HttpError(404, "Queue entry not found.", "NOT_FOUND");
  const updated = await prisma.queueEntry.update({
    where: { id: entry.id },
    data: {
      status,
      ...(status === "CALLED" ? { calledAt: new Date() } : {}),
      ...(status === "COMPLETED" || status === "CANCELLED" || status === "SKIPPED"
        ? { completedAt: new Date() }
        : {}),
    },
  });
  res.json({
    id: updated.id,
    queueNumber: updated.queueNumber,
    tokenCode: `T-${String(updated.queueNumber).padStart(3, "0")}`,
    clinicId: updated.clinicId,
    status: updated.status,
    isWalkIn: true,
    isDemoData: false,
  });
});
