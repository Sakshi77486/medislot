import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth } from "../../middleware/auth.js";
import { HttpError } from "../../middleware/errors.js";
import PDFDocument from "pdfkit";

export const clinicalRouter = Router();

const clinicStaffRoles = ["CLINIC_OWNER", "DOCTOR", "RECEPTIONIST"] as const;

async function assertClinicAccess(clinicId: string, userId: string, isSuperAdmin: boolean) {
  if (isSuperAdmin) return;
  const membership = await prisma.clinicMember.findFirst({
    where: { clinicId, userId, status: "ACTIVE", role: { in: [...clinicStaffRoles] } },
    select: { id: true },
  });
  if (!membership) throw new HttpError(403, "Clinic membership is required.", "FORBIDDEN");
}

clinicalRouter.get("/medical-records", requireAuth, async (req, res) => {
  let patientIds: string[] | undefined;
  if (req.authUser!.platformRole === "PATIENT") {
    const profile = await prisma.patientProfile.findUnique({
      where: { userId: req.authUser!.id },
    });
    if (!profile) return res.json([]);
    patientIds = (
      await prisma.clinicPatient.findMany({
        where: { patientProfileId: profile.id },
        select: { id: true },
      })
    ).map((item) => item.id);
  }
  if (req.authUser!.platformRole !== "PATIENT") {
    const clinicId = typeof req.query.clinicId === "string" ? req.query.clinicId : undefined;
    if (!clinicId && req.authUser!.platformRole !== "SUPER_ADMIN") {
      throw new HttpError(400, "A clinic is required.", "CLINIC_REQUIRED");
    }
    if (clinicId) {
      await assertClinicAccess(
        clinicId,
        req.authUser!.id,
        req.authUser!.platformRole === "SUPER_ADMIN"
      );
    }
  }
  const records = await prisma.medicalRecord.findMany({
    where: {
      ...(typeof req.query.clinicId === "string" ? { clinicId: req.query.clinicId } : {}),
      ...(typeof req.query.patientId === "string" ? { clinicPatientId: req.query.patientId } : {}),
      ...(patientIds ? { clinicPatientId: { in: patientIds } } : {}),
    },
    include: {
      patient: { include: { patient: { include: { user: true } } } },
      clinicDoctor: { include: { doctor: { include: { user: true } } } },
    },
    orderBy: { createdAt: "desc" },
  });
  res.json(records.map((record) => ({
    id: record.id,
    clinicId: record.clinicId,
    clinicName: "",
    patientId: record.clinicPatientId,
    patientName: record.patient.patient.user.name,
    patientNumber: record.patient.patientNumber,
    doctorId: record.clinicDoctorId ?? "",
    doctorName: record.clinicDoctor?.doctor.user.name ?? "",
    appointmentId: record.appointmentId ?? undefined,
    visitDate: record.createdAt.toISOString().slice(0, 10),
    chiefComplaint: "",
    diagnosis: record.diagnosis ?? "",
    clinicalNotes: record.notes ?? "",
    createdAt: record.createdAt.toISOString(),
    isDemoData: false,
  })));
});

clinicalRouter.get("/prescriptions", requireAuth, async (req, res) => {
  let patientIds: string[] | undefined;
  if (req.authUser!.platformRole === "PATIENT") {
    const profile = await prisma.patientProfile.findUnique({
      where: { userId: req.authUser!.id },
    });
    if (!profile) return res.json([]);
    patientIds = (
      await prisma.clinicPatient.findMany({
        where: { patientProfileId: profile.id },
        select: { id: true },
      })
    ).map((item) => item.id);
  }
  if (req.authUser!.platformRole !== "PATIENT") {
    const clinicId = typeof req.query.clinicId === "string" ? req.query.clinicId : undefined;
    if (!clinicId && req.authUser!.platformRole !== "SUPER_ADMIN") {
      throw new HttpError(400, "A clinic is required.", "CLINIC_REQUIRED");
    }
    if (clinicId) {
      await assertClinicAccess(
        clinicId,
        req.authUser!.id,
        req.authUser!.platformRole === "SUPER_ADMIN"
      );
    }
  }
  const prescriptions = await prisma.prescription.findMany({
    where: {
      ...(typeof req.query.clinicId === "string" ? { clinicId: req.query.clinicId } : {}),
      ...(typeof req.query.patientId === "string" ? { clinicPatientId: req.query.patientId } : {}),
      ...(patientIds ? { clinicPatientId: { in: patientIds } } : {}),
    },
    include: {
      patient: { include: { patient: { include: { user: true } } } },
      clinicDoctor: { include: { doctor: { include: { user: true } } } },
      items: true,
      clinic: true,
    },
    orderBy: { issuedAt: "desc" },
  });
  res.json(prescriptions.map((prescription) => ({
    id: prescription.id,
    prescriptionCode: `RX-${prescription.id.slice(0, 8).toUpperCase()}`,
    clinicId: prescription.clinicId,
    clinicName: prescription.clinic.name,
    clinicAddress: prescription.clinic.address ?? "",
    clinicPhone: prescription.clinic.phone ?? "",
    patientId: prescription.clinicPatientId,
    patientName: prescription.patient.patient.user.name,
    patientNumber: prescription.patient.patientNumber,
    doctorId: prescription.clinicDoctorId,
    doctorName: prescription.clinicDoctor.doctor.user.name,
    doctorQualification: prescription.clinicDoctor.doctor.qualification ?? "",
    doctorRegNo: prescription.clinicDoctor.doctor.registrationNumber ?? "",
    appointmentId: prescription.appointmentId ?? undefined,
    issueDate: prescription.issuedAt.toISOString().slice(0, 10),
    diagnosis: prescription.notes ?? "",
    items: prescription.items.map((item) => ({
      id: item.id,
      medicineName: item.medicineName,
      dosage: item.dosage ?? "",
      route: item.route ?? "",
      frequency: item.frequency ?? "",
      durationDays: item.durationDays ?? undefined,
      quantity: item.quantity ?? undefined,
      instructions: item.instructions ?? "",
    })),
    isDemoData: false,
  })));
});

clinicalRouter.post("/consultations", requireAuth, async (req, res) => {
  const input = z.object({
    appointmentId: z.string().uuid(),
    chiefComplaint: z.string().trim().max(1000).optional(),
    diagnosis: z.string().trim().min(1).max(1000),
    clinicalNotes: z.string().trim().max(5000).optional(),
    generalAdvice: z.string().trim().max(1000).optional(),
    followUpDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    prescriptionItems: z.array(z.object({
      medicineName: z.string().trim().min(1).max(200),
      dosage: z.string().trim().max(100).optional(),
      route: z.string().trim().max(100).optional(),
      frequency: z.string().trim().max(100).optional(),
      durationDays: z.number().int().positive().max(365).optional(),
      quantity: z.number().int().positive().max(1000).optional(),
      instructions: z.string().trim().max(500).optional(),
    })).default([]),
  }).parse(req.body);

  const appointment = await prisma.appointment.findUnique({
    where: { id: input.appointmentId },
    include: { doctor: { include: { doctor: true } } },
  });
  if (!appointment) throw new HttpError(404, "Appointment not found.", "NOT_FOUND");
  if (req.authUser!.platformRole !== "SUPER_ADMIN") {
    const membership = await prisma.clinicMember.findFirst({
      where: {
        clinicId: appointment.clinicId,
        userId: req.authUser!.id,
        status: "ACTIVE",
        role: { in: ["CLINIC_OWNER", "DOCTOR"] },
      },
      select: { role: true },
    });
    const isAssignedDoctor =
      membership?.role === "DOCTOR" &&
      appointment.doctor.doctor.userId === req.authUser!.id;
    if (!membership || (membership.role === "DOCTOR" && !isAssignedDoctor)) {
      throw new HttpError(403, "A clinic doctor assignment is required.", "FORBIDDEN");
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    const record = await tx.medicalRecord.create({
      data: {
        clinicId: appointment.clinicId,
        clinicPatientId: appointment.clinicPatientId,
        clinicDoctorId: appointment.clinicDoctorId,
        appointmentId: appointment.id,
        type: "CONSULTATION",
        title: "Consultation",
        diagnosis: input.diagnosis,
        notes: input.clinicalNotes,
      },
    });

    let prescription = null;
    if (input.prescriptionItems.length > 0) {
      prescription = await tx.prescription.create({
        data: {
          clinicId: appointment.clinicId,
          clinicPatientId: appointment.clinicPatientId,
          clinicDoctorId: appointment.clinicDoctorId,
          appointmentId: appointment.id,
          notes: input.generalAdvice ?? input.diagnosis,
          items: {
            create: input.prescriptionItems,
          },
        },
        include: { items: true },
      });
    }
    const updatedAppointment = await tx.appointment.update({
      where: { id: appointment.id },
      data: { status: "COMPLETED", internalNote: input.clinicalNotes },
    });
    await tx.queueEntry.updateMany({
      where: { appointmentId: appointment.id },
      data: { status: "COMPLETED", completedAt: new Date() },
    });
    return { record, prescription, appointment: updatedAppointment };
  });

  res.status(201).json({
    record: {
      id: result.record.id,
      clinicId: result.record.clinicId,
      patientId: result.record.clinicPatientId,
      doctorId: result.record.clinicDoctorId,
      appointmentId: result.record.appointmentId,
      diagnosis: result.record.diagnosis,
      clinicalNotes: result.record.notes,
      createdAt: result.record.createdAt.toISOString(),
      isDemoData: false,
    },
    prescription: result.prescription
      ? { id: result.prescription.id, isDemoData: false }
      : null,
  });
});

clinicalRouter.patch("/prescriptions/:prescriptionId/finalize", requireAuth, async (req, res) => {
  const prescription = await prisma.prescription.findUnique({
    where: { id: String(req.params.prescriptionId) },
  });
  if (!prescription) throw new HttpError(404, "Prescription not found.", "NOT_FOUND");
  await assertClinicAccess(
    prescription.clinicId,
    req.authUser!.id,
    req.authUser!.platformRole === "SUPER_ADMIN"
  );
  if (req.authUser!.platformRole === "PATIENT") {
    throw new HttpError(403, "Clinic membership is required.", "FORBIDDEN");
  }
  const finalized = await prisma.prescription.update({
    where: { id: prescription.id },
    data: { isFinal: true, finalizedAt: new Date(), version: { increment: 1 } },
  });
  res.json(finalized);
});

clinicalRouter.get("/prescriptions/:prescriptionId/pdf", requireAuth, async (req, res) => {
  const prescription = await prisma.prescription.findUnique({
    where: { id: String(req.params.prescriptionId) },
    include: {
      clinic: true,
      patient: { include: { patient: { include: { user: true } } } },
      clinicDoctor: { include: { doctor: { include: { user: true } } } },
      items: true,
    },
  });
  if (!prescription) throw new HttpError(404, "Prescription not found.", "NOT_FOUND");
  if (req.authUser!.platformRole === "PATIENT") {
    if (prescription.patient.patient.userId !== req.authUser!.id) {
      throw new HttpError(403, "You do not have permission to access this prescription.", "FORBIDDEN");
    }
  } else {
    await assertClinicAccess(
      prescription.clinicId,
      req.authUser!.id,
      req.authUser!.platformRole === "SUPER_ADMIN"
    );
  }

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="prescription-${prescription.id}.pdf"`);
  const document = new PDFDocument({ margin: 50 });
  document.pipe(res);
  document.fontSize(20).text(prescription.clinic.name, { align: "center" });
  document.moveDown();
  document.fontSize(12).text(`Patient: ${prescription.patient.patient.user.name}`);
  document.text(`Doctor: ${prescription.clinicDoctor.doctor.user.name}`);
  document.text(`Issued: ${prescription.issuedAt.toISOString().slice(0, 10)}`);
  document.moveDown();
  document.fontSize(14).text("Prescription");
  for (const item of prescription.items) {
    document.moveDown(0.3);
    document.fontSize(11).text(
      `${item.medicineName}${item.dosage ? ` - ${item.dosage}` : ""}${item.frequency ? `, ${item.frequency}` : ""}${item.durationDays ? `, ${item.durationDays} days` : ""}`
    );
    if (item.instructions) document.text(item.instructions);
  }
  if (prescription.notes) {
    document.moveDown();
    document.text(`Notes: ${prescription.notes}`);
  }
  document.end();
});
