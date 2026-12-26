import { createHash, randomBytes } from "node:crypto";
import type { Request, Response } from "express";
import { prisma } from "../../config/prisma.js";
import { env } from "../../config/env.js";
import { HttpError } from "../../middleware/errors.js";
import { hashPassword, verifyPassword } from "../../utils/password.js";
import { createSessionToken, sessionCookieOptions } from "../../utils/session.js";
import { hashSessionToken } from "../../middleware/auth.js";
import type { ClinicMember, User } from "../../generated/prisma/client.js";

type SessionUser = User & { memberships: ClinicMember[] };

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function deriveFrontendRole(user: NonNullable<SessionUser>) {
  if (user.platformRole === "SUPER_ADMIN") return "SUPER_ADMIN";
  if (user.platformRole === "PATIENT") return "PATIENT";
  const membership = user.memberships.find((item) => item.status === "ACTIVE");
  return membership?.role ?? "PATIENT";
}

export async function serializeSessionUser(user: NonNullable<SessionUser>) {
  const memberships = user.memberships
    .filter((item) => item.status === "ACTIVE")
    .map((item) => ({
      clinicId: item.clinicId,
      clinicName: "",
      role: item.role,
      city: "",
      isPrimary: false,
    }));

  if (memberships.length > 0) {
    const clinics = await prisma.clinic.findMany({
      where: { id: { in: memberships.map((item) => item.clinicId) } },
      select: { id: true, name: true, city: true },
    });
    for (const membership of memberships) {
      const clinic = clinics.find((item) => item.id === membership.clinicId);
      membership.clinicName = clinic?.name ?? "";
      membership.city = clinic?.city ?? "";
    }
    memberships[0].isPrimary = true;
  }

  return {
    id: user.id,
    fullName: user.name,
    email: user.email,
    phone: user.phone ?? "",
    role: deriveFrontendRole(user),
    status: user.isActive ? "ACTIVE" : "INACTIVE",
    emailVerified: Boolean(user.emailVerifiedAt),
    clinicMemberships: memberships,
    createdAt: user.createdAt.toISOString(),
  };
}

export async function issueSession(
  res: Response,
  userId: string,
  rememberMe = false,
  req?: Request
) {
  const token = createSessionToken();
  const expiresAt = new Date(
    Date.now() + (rememberMe ? 30 * 24 : 8) * 60 * 60 * 1000
  );
  await prisma.authSession.create({
    data: {
      userId,
      tokenHash: hashSessionToken(token),
      expiresAt,
      userAgent: req?.get("user-agent") ?? null,
      ipAddress: req?.ip ?? null,
    },
  });
  res.cookie(env.SESSION_COOKIE_NAME, token, sessionCookieOptions(expiresAt));
  return expiresAt;
}

export async function register(input: {
  accountType: "PATIENT" | "CLINIC_OWNER";
  fullName: string;
  email: string;
  phone: string;
  password: string;
  procedureName?: string;
  clinicName?: string;
  city?: string;
  state?: string;
}) {
  const existing = await prisma.user.findFirst({
    where: { OR: [{ email: input.email }, { phone: input.phone }] },
  });
  if (existing) {
    throw new HttpError(409, "An account with this email or phone already exists.", "CONFLICT");
  }

  const passwordHash = await hashPassword(input.password);
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        name: input.fullName,
        email: input.email,
        phone: input.phone,
        passwordHash,
        platformRole: input.accountType === "PATIENT" ? "PATIENT" : "USER",
        patientProfile:
          input.accountType === "PATIENT"
            ? { create: { procedureName: input.procedureName ?? null } }
            : undefined,
      },
    });

    if (input.accountType === "CLINIC_OWNER") {
      const baseSlug = (input.clinicName ?? "clinic")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      const slug = `${baseSlug}-${randomBytes(3).toString("hex")}`;
      const clinic = await tx.clinic.create({
        data: {
          name: input.clinicName!,
          slug,
          email: input.email,
          phone: input.phone,
          city: input.city,
          state: input.state,
          status: "PENDING",
        },
      });
      await tx.clinicMember.create({
        data: {
          userId: created.id,
          clinicId: clinic.id,
          role: "CLINIC_OWNER",
          status: "ACTIVE",
        },
      });
    }
    return created;
  });

  return user;
}

export async function login(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    include: { memberships: true },
  });
  if (!user || !user.isActive) {
    throw new HttpError(401, "Invalid email or password.", "INVALID_CREDENTIALS");
  }

  const valid = await verifyPassword(user.passwordHash, password);
  if (!valid) {
    throw new HttpError(401, "Invalid email or password.", "INVALID_CREDENTIALS");
  }
  return user;
}

export async function revokeSession(req: Request, res: Response) {
  const token = req.cookies?.[env.SESSION_COOKIE_NAME];
  if (token) {
    await prisma.authSession.updateMany({
      where: { tokenHash: hashSessionToken(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  res.clearCookie(env.SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
}

export async function forgotPassword(email: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (user) {
    const token = randomBytes(32).toString("base64url");
    await prisma.verificationToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        purpose: "PASSWORD_RESET",
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
  }
  return { message: "If an account exists for that email, reset instructions have been queued." };
}

export async function resetPassword(token: string, password: string) {
  const tokenHash = hashToken(token);
  const verification = await prisma.verificationToken.findFirst({
    where: {
      tokenHash,
      purpose: "PASSWORD_RESET",
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
  });
  if (!verification) {
    throw new HttpError(400, "Reset token is invalid or expired.", "INVALID_TOKEN");
  }
  const passwordHash = await hashPassword(password);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: verification.userId },
      data: { passwordHash },
    }),
    prisma.verificationToken.update({
      where: { id: verification.id },
      data: { usedAt: new Date() },
    }),
    prisma.authSession.updateMany({
      where: { userId: verification.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
}

export async function verifyEmail(token: string) {
  const verification = await prisma.verificationToken.findFirst({
    where: {
      tokenHash: hashToken(token),
      purpose: "EMAIL_VERIFICATION",
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
  });
  if (!verification) {
    throw new HttpError(400, "Verification token is invalid or expired.", "INVALID_TOKEN");
  }
  await prisma.$transaction([
    prisma.user.update({
      where: { id: verification.userId },
      data: { emailVerifiedAt: new Date() },
    }),
    prisma.verificationToken.update({
      where: { id: verification.id },
      data: { usedAt: new Date() },
    }),
  ]);
}
