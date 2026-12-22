import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireClinicRoles } from "../../middleware/auth.js";
import { HttpError } from "../../middleware/errors.js";

export const clinicsRouter = Router();

function serializeClinic(clinic: Awaited<ReturnType<typeof prisma.clinic.findFirst>>) {
  if (!clinic) return null;
  return {
    id: clinic.id,
    name: clinic.name,
    slug: clinic.slug,
    email: clinic.email,
    phone: clinic.phone ?? "",
    address: clinic.address ?? "",
    city: clinic.city ?? "",
    state: clinic.state ?? "",
    pinCode: clinic.pincode ?? "",
    country: clinic.country,
    timezone: clinic.timezone,
    status: clinic.status === "PENDING" ? "PENDING_APPROVAL" : clinic.status,
    imageUrl: "",
    specializations: [],
    ownerId: "",
    ownerName: "",
    workingHours: [],
    holidays: [],
    cancellationPolicy: "Clinic policy applies.",
    allowOnlineBooking: clinic.status === "ACTIVE",
    defaultSlotDurationMin: 20,
    subscriptionPlanId: "",
    subscriptionPlanName: "",
    subscriptionStatus: "TRIALING",
    createdAt: clinic.createdAt.toISOString(),
    isDemoData: false,
  };
}

clinicsRouter.get("/public/clinics", async (req, res) => {
  const city = typeof req.query.city === "string" ? req.query.city : undefined;
  const query = typeof req.query.q === "string" ? req.query.q : undefined;
  const clinics = await prisma.clinic.findMany({
    where: {
      status: "ACTIVE",
      ...(city ? { city: { equals: city, mode: "insensitive" } } : {}),
      ...(query
        ? {
            OR: [
              { name: { contains: query, mode: "insensitive" } },
              { city: { contains: query, mode: "insensitive" } },
              { state: { contains: query, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { name: "asc" },
  });
  res.json(clinics.map(serializeClinic));
});

clinicsRouter.get("/clinics/:clinicId", async (req, res) => {
  const clinic = await prisma.clinic.findUnique({ where: { id: String(req.params.clinicId) } });
  if (!clinic) throw new HttpError(404, "Clinic not found.", "NOT_FOUND");
  res.json(serializeClinic(clinic));
});

const updateClinicSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  email: z.email().optional(),
  phone: z.string().trim().max(20).optional(),
  address: z.string().trim().max(500).optional(),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  pincode: z.string().trim().max(20).optional(),
  timezone: z.string().trim().max(100).optional(),
  bufferMinutes: z.number().int().min(0).max(120).optional(),
});

clinicsRouter.patch(
  "/clinics/:clinicId",
  requireAuth,
  requireClinicRoles("CLINIC_OWNER"),
  async (req, res) => {
    const patch = updateClinicSchema.parse(req.body);
    const clinic = await prisma.clinic.update({
      where: { id: String(req.params.clinicId) },
      data: patch,
    });
    res.json(serializeClinic(clinic));
  }
);

clinicsRouter.get(
  "/super-admin/clinics",
  requireAuth,
  async (req, res) => {
    if (req.authUser!.platformRole !== "SUPER_ADMIN") {
      throw new HttpError(403, "Super administrator access required.", "FORBIDDEN");
    }
    const query = typeof req.query.q === "string" ? req.query.q : undefined;
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const clinics = await prisma.clinic.findMany({
      where: {
        ...(query
          ? { OR: [{ name: { contains: query, mode: "insensitive" } }, { city: { contains: query, mode: "insensitive" } }] }
          : {}),
        ...(status === "ACTIVE" ? { status: "ACTIVE" } : {}),
        ...(status === "PENDING_APPROVAL" ? { status: "PENDING" } : {}),
        ...(status === "SUSPENDED" ? { status: "SUSPENDED" } : {}),
      },
      include: { members: { include: { user: true } } },
      orderBy: { createdAt: "desc" },
    });
    res.json(clinics.map((clinic) => {
      const owner = clinic.members.find((member) => member.role === "CLINIC_OWNER");
      return {
        ...serializeClinic(clinic),
        ownerId: owner?.userId ?? "",
        ownerName: owner?.user.name ?? "",
      };
    }));
  }
);

clinicsRouter.patch(
  "/super-admin/clinics/:clinicId/status",
  requireAuth,
  async (req, res) => {
    if (req.authUser!.platformRole !== "SUPER_ADMIN") {
      throw new HttpError(403, "Super administrator access required.", "FORBIDDEN");
    }
    const input = z.object({
      status: z.enum(["ACTIVE", "PENDING_APPROVAL", "SUSPENDED", "REJECTED"]),
    }).parse(req.body);
    const status =
      input.status === "PENDING_APPROVAL"
        ? "PENDING"
        : input.status === "REJECTED"
          ? "PENDING"
          : input.status;
    const clinic = await prisma.clinic.update({
      where: { id: String(req.params.clinicId) },
      data: { status },
    });
    await prisma.auditLog.create({
      data: {
        actorUserId: req.authUser!.id,
        clinicId: clinic.id,
        action: `CLINIC_STATUS_${input.status}`,
        entityType: "Clinic",
        entityId: clinic.id,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      },
    });
    res.json(serializeClinic(clinic));
  }
);

clinicsRouter.get(
  "/super-admin/users",
  requireAuth,
  async (req, res) => {
    if (req.authUser!.platformRole !== "SUPER_ADMIN") {
      throw new HttpError(403, "Super administrator access required.", "FORBIDDEN");
    }
    const query = typeof req.query.q === "string" ? req.query.q : undefined;
    const users = await prisma.user.findMany({
      where: query
        ? {
            OR: [
              { name: { contains: query, mode: "insensitive" } },
              { email: { contains: query, mode: "insensitive" } },
            ],
          }
        : undefined,
      include: { memberships: true },
      orderBy: { createdAt: "desc" },
    });
    res.json(users.map((user) => ({
      id: user.id,
      fullName: user.name,
      email: user.email,
      phone: user.phone ?? "",
      role: user.platformRole === "SUPER_ADMIN"
        ? "SUPER_ADMIN"
        : user.platformRole === "PATIENT"
          ? "PATIENT"
          : user.memberships.find((item) => item.status === "ACTIVE")?.role ?? "PATIENT",
      status: user.isActive ? "ACTIVE" : "INACTIVE",
      emailVerified: Boolean(user.emailVerifiedAt),
      clinicMemberships: [],
      createdAt: user.createdAt.toISOString(),
    })));
  }
);

clinicsRouter.patch(
  "/super-admin/users/:userId/toggle-status",
  requireAuth,
  async (req, res) => {
    if (req.authUser!.platformRole !== "SUPER_ADMIN") {
      throw new HttpError(403, "Super administrator access required.", "FORBIDDEN");
    }
    const user = await prisma.user.findUnique({ where: { id: String(req.params.userId) } });
    if (!user) throw new HttpError(404, "User not found.", "NOT_FOUND");
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { isActive: !user.isActive },
    });
    res.json({
      id: updated.id,
      fullName: updated.name,
      email: updated.email,
      phone: updated.phone ?? "",
      role: updated.platformRole,
      status: updated.isActive ? "ACTIVE" : "INACTIVE",
      emailVerified: Boolean(updated.emailVerifiedAt),
      clinicMemberships: [],
      createdAt: updated.createdAt.toISOString(),
    });
  }
);

const staffSchema = z.object({
  clinicId: z.string().uuid(),
  fullName: z.string().trim().min(2).max(100),
  email: z.email().trim().toLowerCase(),
  phone: z.string().trim().min(10).max(20),
  role: z.enum(["CLINIC_OWNER", "DOCTOR", "RECEPTIONIST"]),
});

clinicsRouter.get(
  "/clinics/:clinicId/staff",
  requireAuth,
  requireClinicRoles("CLINIC_OWNER"),
  async (req, res) => {
    const members = await prisma.clinicMember.findMany({
      where: { clinicId: String(req.params.clinicId) },
      include: { user: true },
      orderBy: { createdAt: "desc" },
    });
    res.json(members.map((member) => ({
      id: member.id,
      userId: member.userId,
      clinicId: member.clinicId,
      fullName: member.user.name,
      email: member.user.email,
      phone: member.user.phone ?? "",
      role: member.role,
      status: member.status,
      joinedAt: member.createdAt.toISOString().slice(0, 10),
    })));
  }
);

clinicsRouter.post(
  "/clinics/:clinicId/staff",
  requireAuth,
  requireClinicRoles("CLINIC_OWNER"),
  async (req, res) => {
    const input = staffSchema.parse({ ...req.body, clinicId: req.params.clinicId });
    let user = await prisma.user.findUnique({ where: { email: input.email } });
    if (!user) {
      throw new HttpError(400, "The staff member must have a registered account.", "USER_ACCOUNT_REQUIRED");
    }
    const member = await prisma.clinicMember.upsert({
      where: { userId_clinicId: { userId: user.id, clinicId: input.clinicId } },
      update: { role: input.role, status: "ACTIVE" },
      create: {
        userId: user.id,
        clinicId: input.clinicId,
        role: input.role,
        status: "ACTIVE",
      },
    });
    res.status(201).json({
      id: member.id,
      userId: member.userId,
      clinicId: member.clinicId,
      fullName: user.name,
      email: user.email,
      phone: user.phone ?? "",
      role: member.role,
      status: member.status,
      joinedAt: member.createdAt.toISOString().slice(0, 10),
    });
  }
);

clinicsRouter.patch(
  "/staff/:staffId/toggle-status",
  requireAuth,
  async (req, res) => {
    const member = await prisma.clinicMember.findUnique({
      where: { id: String(req.params.staffId) },
      include: { user: true },
    });
    if (!member) throw new HttpError(404, "Staff member not found.", "NOT_FOUND");
    const updated = await prisma.clinicMember.update({
      where: { id: member.id },
      data: { status: member.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" },
    });
    res.json({
      id: updated.id,
      userId: updated.userId,
      clinicId: updated.clinicId,
      fullName: member.user.name,
      email: member.user.email,
      phone: member.user.phone ?? "",
      role: updated.role,
      status: updated.status,
      joinedAt: updated.createdAt.toISOString().slice(0, 10),
    });
  }
);
