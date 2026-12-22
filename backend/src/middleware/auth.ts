import type { NextFunction, Request, Response } from "express";
import { createHash } from "node:crypto";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { HttpError } from "./errors.js";

export function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.[env.SESSION_COOKIE_NAME];
  if (!token) {
    throw new HttpError(401, "Authentication required.", "UNAUTHORIZED");
  }

  const tokenHash = hashSessionToken(token);
  const session = await prisma.authSession.findUnique({
    where: { tokenHash },
    include: { user: { include: { memberships: true } } },
  });

  if (!session || session.revokedAt || session.expiresAt <= new Date() || !session.user.isActive) {
    throw new HttpError(401, "Session is invalid or expired.", "UNAUTHORIZED");
  }

  req.authUser = session.user;
  next();
}

export function requirePlatformRole(...roles: Array<"SUPER_ADMIN" | "USER" | "PATIENT">) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.authUser || !roles.includes(req.authUser.platformRole)) {
      throw new HttpError(403, "You do not have permission to perform this action.", "FORBIDDEN");
    }
    next();
  };
}

export async function requireClinicRole(
  req: Request,
  _res: Response,
  next: NextFunction,
  roles: Array<"CLINIC_OWNER" | "DOCTOR" | "RECEPTIONIST">
) {
  const clinicId = req.params.clinicId || req.body?.clinicId || req.query?.clinicId;
  if (typeof clinicId !== "string") {
    throw new HttpError(400, "A clinic is required.", "CLINIC_REQUIRED");
  }

  const membership = await prisma.clinicMember.findFirst({
    where: {
      clinicId,
      userId: req.authUser?.id,
      status: "ACTIVE",
      role: { in: roles },
    },
  });

  if (!membership) {
    throw new HttpError(403, "Clinic membership is required.", "FORBIDDEN");
  }
  req.authMembership = membership;
  next();
}

export function requireClinicRoles(...roles: Array<"CLINIC_OWNER" | "DOCTOR" | "RECEPTIONIST">) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const clinicId =
      req.params.clinicId ||
      req.body?.clinicId ||
      req.query?.clinicId;
    if (typeof clinicId !== "string") {
      throw new HttpError(400, "A clinic is required.", "CLINIC_REQUIRED");
    }

    const membership = await prisma.clinicMember.findFirst({
      where: {
        clinicId,
        userId: req.authUser?.id,
        status: "ACTIVE",
        role: { in: roles },
      },
    });
    if (!membership) {
      throw new HttpError(403, "Clinic membership is required.", "FORBIDDEN");
    }
    req.authMembership = membership;
    next();
  };
}
