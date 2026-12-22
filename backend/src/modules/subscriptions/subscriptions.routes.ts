import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requirePlatformRole } from "../../middleware/auth.js";
import { HttpError } from "../../middleware/errors.js";

export const subscriptionsRouter = Router();

subscriptionsRouter.get("/plans", async (_req, res) => {
  const plans = await prisma.subscriptionPlan.findMany({
    where: { isActive: true },
    orderBy: { price: "asc" },
  });
  res.json(plans.map((plan) => ({
    id: plan.id,
    name: plan.name,
    code: plan.code,
    description: plan.description ?? "",
    tagline: plan.description ?? "",
    monthlyPriceInr: Number(plan.price),
    annualPriceInr:
      plan.billingInterval === "YEARLY"
        ? Number(plan.price)
        : Number(plan.price) * 10,
    maxDoctors: plan.maxDoctors,
    maxStaff: plan.maxStaff,
    maxClinics: 1,
    features: plan.features ?? [],
    isActive: plan.isActive,
  })));
});

subscriptionsRouter.get("/subscriptions", requireAuth, async (req, res) => {
  const subscriptions = await prisma.subscription.findMany({
    include: { clinic: true, plan: true },
    ...(typeof req.query.clinicId === "string"
      ? { where: { clinicId: String(req.query.clinicId) } }
      : {}),
    orderBy: { createdAt: "desc" },
  });
  res.json(subscriptions.map((subscription) => ({
    id: subscription.id,
    clinicId: subscription.clinicId,
    clinicName: subscription.clinic.name,
    planId: subscription.planId,
    planName: subscription.plan.name,
    status: subscription.status,
    startsAt: subscription.startsAt.toISOString(),
    endsAt: subscription.endsAt?.toISOString(),
    trialEndsAt: subscription.trialEndsAt?.toISOString(),
  })));
});

const planSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(150),
  code: z.string().trim().min(2).max(50),
  description: z.string().trim().max(500).optional(),
  price: z.number().min(0).optional(),
  monthlyPriceInr: z.number().min(0).optional(),
  currency: z.string().length(3).default("INR"),
  billingInterval: z.enum(["MONTHLY", "QUARTERLY", "YEARLY"]).default("MONTHLY"),
  maxDoctors: z.number().int().positive().nullable().optional(),
  maxStaff: z.number().int().positive().nullable().optional(),
  features: z.any().optional(),
  isActive: z.boolean().optional(),
});

subscriptionsRouter.post(
  "/super-admin/plans",
  requireAuth,
  requirePlatformRole("SUPER_ADMIN"),
  async (req, res) => {
    const input = planSchema.parse(req.body);
    const price = input.monthlyPriceInr ?? input.price ?? 0;
    const plan = input.id
      ? await prisma.subscriptionPlan.update({
          where: { id: input.id },
          data: {
            name: input.name,
            code: input.code,
            description: input.description,
            price,
            currency: input.currency,
            billingInterval: input.billingInterval,
            maxDoctors: input.maxDoctors,
            maxStaff: input.maxStaff,
            features: input.features,
            isActive: input.isActive,
          },
        })
      : await prisma.subscriptionPlan.create({
          data: {
            name: input.name,
            code: input.code,
            description: input.description,
            price,
            currency: input.currency,
            billingInterval: input.billingInterval,
            maxDoctors: input.maxDoctors,
            maxStaff: input.maxStaff,
            features: input.features,
            isActive: input.isActive ?? true,
          },
        });
    res.status(input.id ? 200 : 201).json({
      id: plan.id,
      name: plan.name,
      code: plan.code,
      description: plan.description ?? "",
      tagline: plan.description ?? "",
      monthlyPriceInr: Number(plan.price),
      annualPriceInr: plan.billingInterval === "YEARLY" ? Number(plan.price) : Number(plan.price) * 10,
      billingInterval: plan.billingInterval,
      maxDoctors: plan.maxDoctors,
      maxStaff: plan.maxStaff,
      maxClinics: 1,
      features: plan.features ?? [],
      isActive: plan.isActive,
    });
  }
);

subscriptionsRouter.patch(
  "/super-admin/plans/:planId/toggle",
  requireAuth,
  requirePlatformRole("SUPER_ADMIN"),
  async (req, res) => {
    const plan = await prisma.subscriptionPlan.findUnique({
      where: { id: String(req.params.planId) },
    });
    if (!plan) throw new HttpError(404, "Subscription plan not found.", "NOT_FOUND");
    const updated = await prisma.subscriptionPlan.update({
      where: { id: plan.id },
      data: { isActive: !plan.isActive },
    });
    res.json({ id: updated.id, name: updated.name, code: updated.code, isActive: updated.isActive });
  }
);
