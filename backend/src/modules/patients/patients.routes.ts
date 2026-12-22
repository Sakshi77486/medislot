import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireClinicRoles } from "../../middleware/auth.js";
import { HttpError } from "../../middleware/errors.js";

export const patientsRouter = Router();

function serializePatient(record: any) {
  const user = record.patient.user;
  return {
    id: record.id,
    patientNumber: record.patientNumber,
    userId: user.id,
    clinicIds: [record.clinicId],
    fullName: user.name,
    email: user.email,
    phone: user.phone ?? "",
    dateOfBirth: record.patient.dateOfBirth?.toISOString().slice(0, 10) ?? "",
    gender: record.patient.gender ?? "OTHER",
    bloodGroup: record.patient.bloodGroup ?? "",
    address: "",
    city: "",
    emergencyContactName: "",
    emergencyContactPhone: record.patient.emergencyContact ?? "",
    allergies: [],
    chronicConditions: [],
    status: record.status,
    createdAt: record.createdAt.toISOString(),
    isDemoData: false,
  };
}

const patientInclude = { patient: { include: { user: true } } };

patientsRouter.get(
  "/clinics/:clinicId/patients",
  requireAuth,
  requireClinicRoles("CLINIC_OWNER", "DOCTOR", "RECEPTIONIST"),
  async (req, res) => {
    const records = await prisma.clinicPatient.findMany({
      where: { clinicId: String(req.params.clinicId) },
      include: patientInclude,
      orderBy: { createdAt: "desc" },
    });
    res.json(records.map(serializePatient));
  }
);

patientsRouter.get("/patients/me", requireAuth, async (req, res) => {
  const record = await prisma.clinicPatient.findFirst({
    where: { patient: { userId: req.authUser!.id } },
    include: patientInclude,
  });
  if (!record) {
    const profile = await prisma.patientProfile.findUnique({
      where: { userId: req.authUser!.id },
    });
    if (!profile) return res.status(404).json(null);
    return res.status(404).json(null);
  }
  res.json(serializePatient(record));
});

const createPatientSchema = z.object({
  clinicId: z.string().uuid().optional(),
  fullName: z.string().trim().min(2).max(100),
  email: z.email().trim().toLowerCase(),
  phone: z.string().trim().min(10).max(20),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).optional(),
  bloodGroup: z.string().trim().max(10).optional(),
  emergencyContactPhone: z.string().trim().max(20).optional(),
});

patientsRouter.post("/patients", requireAuth, async (req, res) => {
  const input = createPatientSchema.parse(req.body);
  let user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) {
    const randomPassword = await import("node:crypto").then(({ randomBytes }) =>
      randomBytes(24).toString("base64url")
    );
    const passwordHash = await import("../../utils/password.js").then(({ hashPassword }) =>
      hashPassword(randomPassword)
    );
    user = await prisma.user.create({
      data: {
        name: input.fullName,
        email: input.email,
        phone: input.phone,
        passwordHash,
        platformRole: "PATIENT",
        patientProfile: {
          create: {
            dateOfBirth: input.dateOfBirth ? new Date(`${input.dateOfBirth}T00:00:00Z`) : null,
            gender: input.gender,
            bloodGroup: input.bloodGroup,
            emergencyContact: input.emergencyContactPhone,
          },
        },
      },
    });
  }
  const profile = await prisma.patientProfile.findUnique({ where: { userId: user.id } });
  if (!profile) throw new HttpError(400, "Patient profile not found.", "PATIENT_PROFILE_REQUIRED");

  const clinicId = input.clinicId;
  if (!clinicId) throw new HttpError(400, "A clinic is required.", "CLINIC_REQUIRED");
  const record = await prisma.clinicPatient.upsert({
    where: { clinicId_patientProfileId: { clinicId, patientProfileId: profile.id } },
    update: {},
    create: {
      clinicId,
      patientProfileId: profile.id,
      patientNumber: `MS-${Date.now().toString().slice(-8)}${Math.floor(Math.random() * 100)
        .toString()
        .padStart(2, "0")}`,
    },
  });
  const result = await prisma.clinicPatient.findUnique({
    where: { id: record.id },
    include: patientInclude,
  });
  res.status(201).json(serializePatient(result));
});

patientsRouter.patch("/patients/:patientId", requireAuth, async (req, res) => {
  const record = await prisma.clinicPatient.findUnique({
    where: { id: String(req.params.patientId) },
    include: patientInclude,
  });
  if (!record) throw new HttpError(404, "Patient not found.", "NOT_FOUND");
  const input = z.object({
    dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    gender: z.enum(["MALE", "FEMALE", "OTHER"]).optional(),
    bloodGroup: z.string().trim().max(10).optional(),
  }).parse(req.body);
  await prisma.patientProfile.update({
    where: { id: record.patientProfileId },
    data: {
      dateOfBirth: input.dateOfBirth ? new Date(`${input.dateOfBirth}T00:00:00Z`) : undefined,
      gender: input.gender,
      bloodGroup: input.bloodGroup,
    },
  });
  const updated = await prisma.clinicPatient.findUnique({
    where: { id: record.id },
    include: patientInclude,
  });
  res.json(serializePatient(updated));
});
