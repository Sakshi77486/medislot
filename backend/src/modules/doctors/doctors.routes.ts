import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireClinicRoles } from "../../middleware/auth.js";
import { HttpError } from "../../middleware/errors.js";

export const doctorsRouter = Router();

function serializeDoctor(profile: any) {
  const affiliations = (profile.clinicAssignments ?? []).map((item: any) => ({
    clinicId: item.clinicId,
    clinicName: item.clinic.name,
    city: item.clinic.city ?? "",
    state: item.clinic.state ?? "",
    consultationFee: Number(item.consultationFee),
    slotDurationMin: item.consultationDuration,
    isActive: item.isActive,
    weeklySchedule: (item.availability ?? []).map((availability: any) => ({
      day: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"][
        availability.dayOfWeek
      ],
      enabled: availability.isActive,
      startTime: availability.startTime.toISOString().slice(11, 16),
      endTime: availability.endTime.toISOString().slice(11, 16),
    })),
  }));
  return {
    id: profile.id,
    userId: profile.userId,
    fullName: profile.user.name,
    email: profile.user.email,
    phone: profile.user.phone ?? "",
    qualification: profile.qualification ?? "",
    specialization: profile.specialization,
    registrationNumber: profile.registrationNumber ?? "",
    experienceYears: profile.experienceYears,
    bio: "",
    languages: [],
    avatarUrl: "",
    status: profile.status,
    reviewCount: 0,
    averageRating: null,
    affiliations,
    exceptions: (profile.clinicAssignments ?? []).flatMap((item: any) =>
      (item.exceptions ?? []).map((exception: any) => ({
        id: exception.id,
        doctorId: profile.id,
        clinicId: item.clinicId,
        date: exception.date.toISOString().slice(0, 10),
        type: exception.type,
        startTime: exception.startTime?.toISOString().slice(11, 16),
        endTime: exception.endTime?.toISOString().slice(11, 16),
        reason: exception.reason ?? "",
      }))
    ),
    isDemoData: false,
  };
}

const doctorInclude = {
  user: true,
  clinicAssignments: {
    include: {
      clinic: true,
      availability: true,
      exceptions: true,
    },
  },
};

doctorsRouter.get("/public/doctors", async (req, res) => {
  const specialization =
    typeof req.query.specialization === "string" ? req.query.specialization : undefined;
  const clinicId = typeof req.query.clinicId === "string" ? req.query.clinicId : undefined;
  const query = typeof req.query.q === "string" ? req.query.q : undefined;
  const city = typeof req.query.city === "string" ? req.query.city : undefined;
  const state = typeof req.query.state === "string" ? req.query.state : undefined;
  const maxFee =
    typeof req.query.maxFee === "string" ? Number(req.query.maxFee) : undefined;
  const profiles = await prisma.doctorProfile.findMany({
    where: {
      status: "ACTIVE",
      ...(specialization
        ? { specialization: { equals: specialization, mode: "insensitive" } }
        : {}),
      ...(clinicId
        ? { clinicAssignments: { some: { clinicId, isActive: true } } }
        : {}),
      ...(query
        ? {
            OR: [
              { user: { name: { contains: query, mode: "insensitive" } } },
              { specialization: { contains: query, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: doctorInclude,
  });
  const serialized = profiles.map(serializeDoctor);
  const filtered = serialized.filter((doctor: any) => {
    if (city && !doctor.affiliations.some((item: any) =>
      item.city.toLowerCase() === city.toLowerCase()
    )) return false;
    if (state && !doctor.affiliations.some((item: any) =>
      item.state.toLowerCase() === state.toLowerCase()
    )) return false;
    if (Number.isFinite(maxFee) && !doctor.affiliations.some((item: any) =>
      item.consultationFee <= maxFee!
    )) return false;
    return true;
  });
  res.json(filtered);
});

doctorsRouter.get("/doctors/:doctorId", async (req, res) => {
  const profile = await prisma.doctorProfile.findUnique({
    where: { id: String(req.params.doctorId) },
    include: doctorInclude,
  });
  if (!profile) throw new HttpError(404, "Doctor not found.", "NOT_FOUND");
  res.json(serializeDoctor(profile));
});

doctorsRouter.get("/clinics/:clinicId/doctors", async (req, res) => {
  const profiles = await prisma.doctorProfile.findMany({
    where: {
      status: "ACTIVE",
      clinicAssignments: {
        some: { clinicId: String(req.params.clinicId), isActive: true },
      },
    },
    include: doctorInclude,
  });
  res.json(profiles.map(serializeDoctor));
});

const assignDoctorSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.email().trim().toLowerCase(),
  phone: z.string().trim().min(10).max(20),
  qualification: z.string().trim().max(150).optional(),
  specialization: z.string().trim().min(2).max(150),
  registrationNumber: z.string().trim().max(100).optional(),
  experienceYears: z.number().int().min(0).max(80).default(0),
  consultationFee: z.number().min(0).default(0),
  slotDurationMin: z.number().int().min(5).max(240).default(15),
});

doctorsRouter.post(
  "/clinics/:clinicId/doctors",
  requireAuth,
  requireClinicRoles("CLINIC_OWNER"),
  async (req, res) => {
    const input = assignDoctorSchema.parse(req.body);
    const existingUser = await prisma.user.findUnique({
      where: { email: input.email },
      include: { doctorProfile: true },
    });
    if (existingUser?.doctorProfile) {
      await prisma.clinicDoctor.upsert({
        where: {
          clinicId_doctorProfileId: {
            clinicId: String(req.params.clinicId),
            doctorProfileId: existingUser.doctorProfile.id,
          },
        },
        update: {
          consultationFee: input.consultationFee,
          consultationDuration: input.slotDurationMin,
          isActive: true,
        },
        create: {
          clinicId: String(req.params.clinicId),
          doctorProfileId: existingUser.doctorProfile.id,
          consultationFee: input.consultationFee,
          consultationDuration: input.slotDurationMin,
          isActive: true,
        },
      });
    } else {
      throw new HttpError(
        400,
        "Doctor account must be registered before assignment.",
        "DOCTOR_ACCOUNT_REQUIRED"
      );
    }
    const profile = await prisma.doctorProfile.findUnique({
      where: { id: existingUser!.doctorProfile!.id },
      include: doctorInclude,
    });
    res.status(201).json(serializeDoctor(profile));
  }
);
