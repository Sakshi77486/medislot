import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireClinicRoles } from "../../middleware/auth.js";
import { HttpError } from "../../middleware/errors.js";

export const appointmentsRouter = Router();

function serializeAppointment(appointment: any) {
  const date = appointment.startAt.toISOString().slice(0, 10);
  return {
    id: appointment.id,
    bookingCode: appointment.appointmentNumber,
    clinicId: appointment.clinicId,
    clinicName: appointment.clinic.name,
    doctorId: appointment.clinicDoctorId,
    doctorName: appointment.doctor.doctor.user.name,
    doctorSpecialization: appointment.doctor.doctor.specialization,
    patientId: appointment.clinicPatientId,
    patientNumber: appointment.patient.patientNumber,
    patientName: appointment.patient.patient.user.name,
    patientPhone: appointment.patient.patient.user.phone ?? "",
    date,
    startTime: appointment.startAt.toISOString().slice(11, 16),
    endTime: appointment.endAt.toISOString().slice(11, 16),
    status: appointment.status === "IN_PROGRESS" ? "IN_CONSULTATION" : appointment.status,
    consultationFee: Number(appointment.doctor.consultationFee),
    reasonForVisit: appointment.patientReason ?? "",
    isWalkIn: appointment.isWalkIn,
    createdAt: appointment.createdAt.toISOString(),
    isDemoData: false,
  };
}

const appointmentInclude = {
  clinic: true,
  doctor: { include: { doctor: { include: { user: true } } } },
  patient: { include: { patient: { include: { user: true } } } },
};

function addMinutes(date: Date, minutes: number) {
  return new Date(date.getTime() + minutes * 60_000);
}

appointmentsRouter.get("/doctors/:doctorId/availability", async (req, res) => {
  const clinicId =
    typeof req.query.clinicId === "string" ? req.query.clinicId : "";
  const date =
    typeof req.query.date === "string" ? req.query.date : "";
  if (!clinicId || !date) {
    throw new HttpError(400, "clinicId and date are required.", "VALIDATION_ERROR");
  }

  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime())) {
    throw new HttpError(400, "Invalid date.", "VALIDATION_ERROR");
  }

  const assignment = await prisma.clinicDoctor.findUnique({
    where: {
      clinicId_doctorProfileId: {
        clinicId,
        doctorProfileId: String(req.params.doctorId),
      },
    },
    include: {
      availability: true,
      exceptions: true,
    },
  });
  if (!assignment || !assignment.isActive) {
    res.json([]);
    return;
  }

  const holiday = await prisma.clinicHoliday.findUnique({
    where: { clinicId_date: { clinicId, date: parsedDate } },
  });
  if (holiday) {
    res.json([]);
    return;
  }

  const exception = assignment.exceptions.find(
    (item) => item.date.toISOString().slice(0, 10) === date
  );
  if (exception?.type === "BLOCKED") {
    res.json([]);
    return;
  }

  let windows = [];
  if (exception?.type === "EXTRA_HOURS" && exception.startTime && exception.endTime) {
    windows = [{
      startTime: exception.startTime,
      endTime: exception.endTime,
      slotDuration: assignment.consultationDuration,
    }];
  } else {
    const dayOfWeek = (parsedDate.getUTCDay() + 6) % 7;
    windows = assignment.availability
      .filter((item) => item.isActive && item.dayOfWeek === dayOfWeek)
      .map((item) => ({
        startTime: item.startTime,
        endTime: item.endTime,
        slotDuration: item.slotDuration,
      }));
  }

  const existing = await prisma.appointment.findMany({
    where: {
      clinicId,
      clinicDoctorId: assignment.id,
      startAt: {
        gte: parsedDate,
        lt: addMinutes(parsedDate, 24 * 60),
      },
      status: {
        in: ["PENDING", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS"],
      },
    },
  });

  const slots: Array<{ startTime: string; endTime: string; available: boolean; reason?: string }> = [];
  for (const window of windows) {
    const startBase = window.startTime.toISOString().slice(11, 16);
    const endBase = window.endTime.toISOString().slice(11, 16);
    const [startHour, startMinute] = startBase.split(":").map(Number);
    const [endHour, endMinute] = endBase.split(":").map(Number);
    let cursor = new Date(`${date}T${String(startHour).padStart(2, "0")}:${String(startMinute).padStart(2, "0")}:00.000Z`);
    const end = new Date(`${date}T${String(endHour).padStart(2, "0")}:${String(endMinute).padStart(2, "0")}:00.000Z`);
    const duration = window.slotDuration;

    while (addMinutes(cursor, duration) <= end) {
      const slotEnd = addMinutes(cursor, duration);
      const conflict = existing.some(
        (item) => item.startAt < slotEnd && item.endAt > cursor
      );
      slots.push({
        startTime: cursor.toISOString().slice(11, 16),
        endTime: slotEnd.toISOString().slice(11, 16),
        available: !conflict,
        ...(conflict ? { reason: "Booked" } : {}),
      });
      cursor = addMinutes(cursor, duration + assignment.bufferMinutes);
    }
  }
  res.json(slots);
});

const createAppointmentSchema = z.object({
  clinicId: z.string().uuid(),
  doctorId: z.string().uuid(),
  patientId: z.union([z.string().uuid(), z.literal("")]).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  reasonForVisit: z.string().trim().max(1000).optional(),
  isWalkIn: z.boolean().optional(),
  idempotencyKey: z.string().trim().min(8).max(100).optional(),
});

appointmentsRouter.post("/appointments", requireAuth, async (req, res) => {
  const input = createAppointmentSchema.parse(req.body);
  if (input.idempotencyKey) {
    const existing = await prisma.appointment.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
      include: appointmentInclude,
    });
    if (existing) {
      res.json({ ...serializeAppointment(existing), duplicate: true });
      return;
    }
  }

  const assignment = await prisma.clinicDoctor.findUnique({
    where: {
      clinicId_doctorProfileId: {
        clinicId: input.clinicId,
        doctorProfileId: input.doctorId,
      },
    },
  });
  if (!assignment || !assignment.isActive) {
    throw new HttpError(400, "Doctor is not active at this clinic.", "DOCTOR_INACTIVE");
  }

  let clinicPatientId =
    input.patientId && input.patientId.length > 0 ? input.patientId : undefined;
  if (!clinicPatientId) {
    const userProfile = await prisma.patientProfile.findUnique({
      where: { userId: req.authUser!.id },
    });
    if (!userProfile) {
      throw new HttpError(400, "A patient profile is required.", "PATIENT_PROFILE_REQUIRED");
    }
    const linked = await prisma.clinicPatient.upsert({
      where: {
        clinicId_patientProfileId: {
          clinicId: input.clinicId,
          patientProfileId: userProfile.id,
        },
      },
      update: {},
      create: {
        clinicId: input.clinicId,
        patientProfileId: userProfile.id,
        patientNumber: `MS-${randomNumber()}`,
      },
    });
    clinicPatientId = linked.id;
  }

  const startAt = new Date(`${input.date}T${input.startTime}:00.000Z`);
  const endAt = addMinutes(startAt, assignment.consultationDuration);
  if (startAt <= new Date()) {
    throw new HttpError(400, "Appointment start time must be in the future.", "INVALID_SLOT");
  }

  try {
    const appointment = await prisma.$transaction(async (tx) => {
      const conflict = await tx.appointment.findFirst({
        where: {
          clinicId: input.clinicId,
          clinicDoctorId: assignment.id,
          status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS"] },
          AND: [{ startAt: { lt: endAt } }, { endAt: { gt: startAt } }],
        },
      });
      if (conflict) {
        throw new HttpError(409, "Slot is no longer available.", "SLOT_CONFLICT");
      }

      return tx.appointment.create({
        data: {
          clinicId: input.clinicId,
          clinicDoctorId: assignment.id,
          clinicPatientId,
          appointmentNumber: `APT-${randomNumber()}`,
          status: input.isWalkIn ? "CONFIRMED" : "PENDING",
          bookingSource: input.isWalkIn ? "RECEPTIONIST" : "PATIENT_PORTAL",
          isWalkIn: Boolean(input.isWalkIn),
          startAt,
          endAt,
          patientReason: input.reasonForVisit,
          createdByUserId: req.authUser!.id,
          idempotencyKey: input.idempotencyKey,
          expiresAt: input.isWalkIn ? null : new Date(Date.now() + 30 * 60 * 1000),
        },
        include: appointmentInclude,
      });
    });
    res.status(201).json(serializeAppointment(appointment));
  } catch (error: any) {
    if (error?.code === "23P01" || error?.code === "P2002") {
      throw new HttpError(409, "Slot is no longer available.", "SLOT_CONFLICT");
    }
    throw error;
  }
});

function randomNumber() {
  return `${Date.now().toString().slice(-8)}${Math.floor(Math.random() * 100)
    .toString()
    .padStart(2, "0")}`;
}

appointmentsRouter.get("/appointments", requireAuth, async (req, res) => {
  const clinicId = typeof req.query.clinicId === "string" ? req.query.clinicId : undefined;
  const doctorId = typeof req.query.doctorId === "string" ? req.query.doctorId : undefined;
  const date = typeof req.query.date === "string" ? req.query.date : undefined;

  if (req.authUser!.platformRole === "PATIENT") {
    const profile = await prisma.patientProfile.findUnique({
      where: { userId: req.authUser!.id },
    });
    if (!profile) {
      res.json([]);
      return;
    }
    const patients = await prisma.clinicPatient.findMany({
      where: { patientProfileId: profile.id },
      select: { id: true, clinicId: true },
    });
    const appointments = await prisma.appointment.findMany({
      where: {
        clinicId: {
          in: [...new Set(patients.map((item) => item.clinicId))],
        },
        clinicPatientId: { in: patients.map((item) => item.id) },
        ...(date ? { startAt: { gte: new Date(`${date}T00:00:00Z`), lt: addMinutes(new Date(`${date}T00:00:00Z`), 1440) } } : {}),
      },
      include: appointmentInclude,
      orderBy: { startAt: "desc" },
    });
    res.json(appointments.map(serializeAppointment));
    return;
  }

  if (!clinicId) throw new HttpError(400, "A clinic is required.", "CLINIC_REQUIRED");
  if (req.authUser!.platformRole !== "SUPER_ADMIN") {
    const membership = await prisma.clinicMember.findFirst({
      where: {
        clinicId,
        userId: req.authUser!.id,
        status: "ACTIVE",
        role: { in: ["CLINIC_OWNER", "DOCTOR", "RECEPTIONIST"] },
      },
    });
    if (!membership) throw new HttpError(403, "Clinic membership is required.", "FORBIDDEN");
  }
  const appointments = await prisma.appointment.findMany({
    where: {
      clinicId,
      ...(doctorId ? { clinicDoctorId: doctorId } : {}),
      ...(date ? { startAt: { gte: new Date(`${date}T00:00:00Z`), lt: addMinutes(new Date(`${date}T00:00:00Z`), 1440) } } : {}),
    },
    include: appointmentInclude,
    orderBy: { startAt: "asc" },
  });
  res.json(appointments.map(serializeAppointment));
});

const transitionSchema = z.object({
  status: z.enum([
    "PENDING",
    "CONFIRMED",
    "ALTERNATIVE_PROPOSED",
    "REJECTED",
    "CHECKED_IN",
    "IN_CONSULTATION",
    "COMPLETED",
    "CANCELLED",
    "NO_SHOW",
  ]),
  reason: z.string().trim().max(500).optional(),
});

appointmentsRouter.patch("/appointments/:appointmentId/status", requireAuth, async (req, res) => {
  const { status, reason } = transitionSchema.parse(req.body);
  const appointment = await prisma.appointment.findUnique({
    where: { id: String(req.params.appointmentId) },
    include: appointmentInclude,
  });
  if (!appointment) throw new HttpError(404, "Appointment not found.", "NOT_FOUND");

  const databaseStatus =
    status === "IN_CONSULTATION" ? "IN_PROGRESS" : status;
  const allowedTransitions: Record<string, string[]> = {
    PENDING: ["CONFIRMED", "ALTERNATIVE_PROPOSED", "REJECTED", "CANCELLED", "EXPIRED"],
    CONFIRMED: ["CHECKED_IN", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"],
    CHECKED_IN: ["IN_PROGRESS", "CANCELLED", "NO_SHOW"],
    IN_PROGRESS: ["COMPLETED", "CANCELLED"],
  };
  if (!allowedTransitions[appointment.status]?.includes(databaseStatus)) {
    throw new HttpError(409, `Invalid transition from ${appointment.status}.`, "INVALID_TRANSITION");
  }

  const updated = await prisma.appointment.update({
    where: { id: appointment.id },
    data: {
      status: databaseStatus,
      ...(databaseStatus === "CANCELLED"
        ? { cancelledAt: new Date(), cancellationReason: reason }
        : {}),
    },
    include: appointmentInclude,
  });
  res.json(serializeAppointment(updated));
});

appointmentsRouter.patch("/appointments/:appointmentId/accept", requireAuth, async (req, res) => {
  const appointment = await prisma.appointment.findUnique({
    where: { id: String(req.params.appointmentId) },
  });
  if (!appointment) throw new HttpError(404, "Appointment not found.", "NOT_FOUND");
  if (appointment.status !== "PENDING") {
    throw new HttpError(409, "Only pending requests can be accepted.", "INVALID_TRANSITION");
  }
  const updated = await prisma.appointment.update({
    where: { id: appointment.id },
    data: { status: "CONFIRMED", expiresAt: null },
    include: appointmentInclude,
  });
  await prisma.appointmentEvent.create({
    data: {
      appointmentId: appointment.id,
      type: "ACCEPTED",
      actorUserId: req.authUser!.id,
    },
  });
  res.json(serializeAppointment(updated));
});

appointmentsRouter.patch("/appointments/:appointmentId/reject", requireAuth, async (req, res) => {
  const input = z.object({
    reason: z.string().trim().max(500).optional(),
  }).parse(req.body);
  const appointment = await prisma.appointment.findUnique({
    where: { id: String(req.params.appointmentId) },
  });
  if (!appointment) throw new HttpError(404, "Appointment not found.", "NOT_FOUND");
  if (appointment.status !== "PENDING") {
    throw new HttpError(409, "Only pending requests can be rejected.", "INVALID_TRANSITION");
  }
  const updated = await prisma.appointment.update({
    where: { id: appointment.id },
    data: {
      status: "REJECTED",
      expiresAt: null,
      rejectedAt: new Date(),
      rejectionReason: input.reason,
    },
    include: appointmentInclude,
  });
  await prisma.appointmentEvent.create({
    data: {
      appointmentId: appointment.id,
      type: "REJECTED",
      actorUserId: req.authUser!.id,
      metadata: input.reason ? { reason: input.reason } : undefined,
    },
  });
  res.json(serializeAppointment(updated));
});

appointmentsRouter.patch("/appointments/:appointmentId/propose-alternative", requireAuth, async (req, res) => {
  const input = z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
    reason: z.string().trim().max(500).optional(),
  }).parse(req.body);
  const appointment = await prisma.appointment.findUnique({
    where: { id: String(req.params.appointmentId) },
  });
  if (!appointment) throw new HttpError(404, "Appointment not found.", "NOT_FOUND");
  if (appointment.status !== "PENDING") {
    throw new HttpError(409, "Only pending requests can receive alternatives.", "INVALID_TRANSITION");
  }
  const assignment = await prisma.clinicDoctor.findUnique({
    where: { clinicId_id: { clinicId: appointment.clinicId, id: appointment.clinicDoctorId } },
  });
  if (!assignment) throw new HttpError(404, "Doctor assignment not found.", "NOT_FOUND");
  const proposedStartAt = new Date(`${input.date}T${input.startTime}:00.000Z`);
  const proposedEndAt = new Date(proposedStartAt.getTime() + assignment.consultationDuration * 60_000);

  const conflict = await prisma.appointment.findFirst({
    where: {
      id: { not: appointment.id },
      clinicId: appointment.clinicId,
      clinicDoctorId: appointment.clinicDoctorId,
      status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS", "ALTERNATIVE_PROPOSED"] },
      AND: [{ startAt: { lt: proposedEndAt } }, { endAt: { gt: proposedStartAt } }],
    },
  });
  if (conflict) throw new HttpError(409, "Proposed slot is unavailable.", "SLOT_CONFLICT");

  const updated = await prisma.appointment.update({
    where: { id: appointment.id },
    data: {
      status: "ALTERNATIVE_PROPOSED",
      proposedStartAt,
      proposedEndAt,
      proposedAt: new Date(),
      proposedReason: input.reason,
    },
    include: appointmentInclude,
  });
  await prisma.appointmentEvent.create({
    data: {
      appointmentId: appointment.id,
      type: "ALTERNATIVE_PROPOSED",
      actorUserId: req.authUser!.id,
      metadata: { proposedStartAt: proposedStartAt.toISOString(), reason: input.reason },
    },
  });
  res.json(serializeAppointment(updated));
});

appointmentsRouter.patch("/appointments/:appointmentId/accept-alternative", requireAuth, async (req, res) => {
  const appointment = await prisma.appointment.findUnique({
    where: { id: String(req.params.appointmentId) },
  });
  if (!appointment) throw new HttpError(404, "Appointment not found.", "NOT_FOUND");
  if (appointment.status !== "ALTERNATIVE_PROPOSED" || !appointment.proposedStartAt || !appointment.proposedEndAt) {
    throw new HttpError(409, "No alternative appointment is awaiting acceptance.", "INVALID_TRANSITION");
  }
  const conflict = await prisma.appointment.findFirst({
    where: {
      id: { not: appointment.id },
      clinicId: appointment.clinicId,
      clinicDoctorId: appointment.clinicDoctorId,
      status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS"] },
      AND: [{ startAt: { lt: appointment.proposedEndAt } }, { endAt: { gt: appointment.proposedStartAt } }],
    },
  });
  if (conflict) throw new HttpError(409, "Alternative slot is no longer available.", "SLOT_CONFLICT");

  const updated = await prisma.appointment.update({
    where: { id: appointment.id },
    data: {
      status: "CONFIRMED",
      startAt: appointment.proposedStartAt,
      endAt: appointment.proposedEndAt,
      expiresAt: null,
    },
    include: appointmentInclude,
  });
  await prisma.appointmentEvent.create({
    data: {
      appointmentId: appointment.id,
      type: "ALTERNATIVE_ACCEPTED",
      actorUserId: req.authUser!.id,
    },
  });
  res.json(serializeAppointment(updated));
});

appointmentsRouter.patch("/appointments/:appointmentId/reschedule", requireAuth, async (req, res) => {
  const input = z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
  }).parse(req.body);
  const appointment = await prisma.appointment.findUnique({
    where: { id: String(req.params.appointmentId) },
  });
  if (!appointment) throw new HttpError(404, "Appointment not found.", "NOT_FOUND");
  const assignment = await prisma.clinicDoctor.findUnique({
    where: { clinicId_id: { clinicId: appointment.clinicId, id: appointment.clinicDoctorId } },
  });
  if (!assignment) throw new HttpError(404, "Doctor assignment not found.", "NOT_FOUND");

  const startAt = new Date(`${input.date}T${input.startTime}:00.000Z`);
  const endAt = addMinutes(startAt, assignment.consultationDuration);
  const conflict = await prisma.appointment.findFirst({
    where: {
      id: { not: appointment.id },
      clinicId: appointment.clinicId,
      clinicDoctorId: appointment.clinicDoctorId,
      status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS"] },
      AND: [{ startAt: { lt: endAt } }, { endAt: { gt: startAt } }],
    },
  });
  if (conflict) throw new HttpError(409, "Requested slot is unavailable.", "SLOT_CONFLICT");

  const updated = await prisma.appointment.update({
    where: { id: appointment.id },
    data: { startAt, endAt, status: "CONFIRMED" },
    include: appointmentInclude,
  });
  res.json(serializeAppointment(updated));
});
