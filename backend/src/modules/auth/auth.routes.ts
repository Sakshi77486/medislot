import { Router } from "express";
import { prisma } from "../../config/prisma.js";
import { HttpError } from "../../middleware/errors.js";
import { requireAuth } from "../../middleware/auth.js";
import { hashPassword, verifyPassword } from "../../utils/password.js";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  patientOnboardingSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "./auth.schemas.js";
import {
  forgotPassword,
  issueSession,
  login,
  register,
  resetPassword,
  revokeSession,
  serializeSessionUser,
  verifyEmail,
} from "./auth.service.js";

export const authRouter = Router();

authRouter.post("/register", async (req, res) => {
  const input = registerSchema.parse(req.body);
  await register(input);
  res.status(201).json({
    success: true,
    message: "Account created successfully.",
  });
});

authRouter.post("/login", async (req, res) => {
  const input = loginSchema.parse(req.body);
  const user = await login(input.email, input.password);
  const expiresAt = await issueSession(res, user.id, input.rememberMe, req);
  const serialized = await serializeSessionUser(user);
  res.json({
    success: true,
    user: serialized,
    isDemoSession: false,
    expiresAt: expiresAt.toISOString(),
  });
});

authRouter.post("/logout", requireAuth, async (req, res) => {
  await revokeSession(req, res);
  res.json({ success: true, message: "Logged out successfully." });
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.authUser!.id },
    include: { memberships: true },
  });
  if (!user) throw new HttpError(401, "Session is invalid.", "UNAUTHORIZED");
  res.json({
    success: true,
    user: await serializeSessionUser(user),
  });
});

authRouter.post("/forgot-password", async (req, res) => {
  const input = forgotPasswordSchema.parse(req.body);
  const result = await forgotPassword(input.email);
  res.json({ success: true, ...result });
});

authRouter.post("/reset-password", async (req, res) => {
  const input = resetPasswordSchema.parse(req.body);
  await resetPassword(input.token, input.password);
  res.json({ success: true, message: "Password updated successfully." });
});

authRouter.post("/verify-email", async (req, res) => {
  const input = verifyEmailSchema.parse(req.body);
  await verifyEmail(input.token);
  res.json({ success: true, message: "Email verification confirmed." });
});

authRouter.patch("/patient-onboarding", requireAuth, async (req, res) => {
  const input = patientOnboardingSchema.parse(req.body);
  await prisma.patientProfile.update({
    where: { userId: req.authUser!.id },
    data: {
      procedureName: input.procedureName,
      preferredDoctorId: input.preferredDoctorId,
    },
  });
  res.json({ success: true, message: "Patient onboarding saved." });
});

authRouter.post("/change-password", requireAuth, async (req, res) => {
  const input = changePasswordSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { id: req.authUser!.id } });
  if (!user || !(await verifyPassword(user.passwordHash, input.currentPassword))) {
    throw new HttpError(400, "Current password is incorrect.", "INVALID_PASSWORD");
  }
  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(input.newPassword) },
    }),
    prisma.authSession.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
  res.json({ success: true, message: "Password changed successfully." });
});
