import { z } from "zod";

export const registerSchema = z.discriminatedUnion("accountType", [
  z.object({
    accountType: z.literal("PATIENT"),
    fullName: z.string().trim().min(2).max(100),
    email: z.email().trim().toLowerCase(),
    phone: z.string().trim().min(10).max(20),
    password: z.string().min(12).max(72),
    procedureName: z.string().trim().min(2).max(150),
  }),
  z.object({
    accountType: z.literal("CLINIC_OWNER"),
    fullName: z.string().trim().min(2).max(100),
    email: z.email().trim().toLowerCase(),
    phone: z.string().trim().min(10).max(20),
    password: z.string().min(12).max(72),
    clinicName: z.string().trim().min(2).max(150),
    city: z.string().trim().min(2).max(100),
    state: z.string().trim().min(2).max(100),
  }),
]);

export const loginSchema = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(1).max(72),
  rememberMe: z.boolean().optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.email().trim().toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(20),
  password: z.string().min(12).max(72),
});

export const verifyEmailSchema = z.object({
  token: z.string().min(20),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: z.string().min(12).max(72),
});

export const patientOnboardingSchema = z.object({
  procedureName: z.string().trim().min(2).max(150).optional(),
  preferredDoctorId: z.uuid().optional(),
});
