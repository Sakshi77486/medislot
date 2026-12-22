import { Router } from "express";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requirePlatformRole } from "../../middleware/auth.js";

export const analyticsRouter = Router();

analyticsRouter.get("/clinics/:clinicId/analytics", requireAuth, async (req, res) => {
  const clinicId = String(req.params.clinicId);
  const appointments = await prisma.appointment.findMany({
    where: { clinicId },
    include: { doctor: { include: { doctor: true } } },
  });
  const statusDistribution = Object.entries(
    appointments.reduce<Record<string, number>>((counts, appointment) => {
      counts[appointment.status] = (counts[appointment.status] ?? 0) + 1;
      return counts;
    }, {})
  ).map(([name, value]) => ({ name: name.replaceAll("_", " "), value }));
  res.json({
    isDemoData: false,
    appointmentTrend: [],
    revenueTrend: [],
    doctorPerformance: [],
    statusDistribution,
  });
});

analyticsRouter.get(
  "/super-admin/analytics",
  requireAuth,
  requirePlatformRole("SUPER_ADMIN"),
  async (_req, res) => {
    const [clinicCount, appointmentCount, subscriptions] = await Promise.all([
      prisma.clinic.count(),
      prisma.appointment.count(),
      prisma.subscription.findMany({ include: { plan: true } }),
    ]);
    const planCounts = subscriptions.reduce<Record<string, number>>((counts, subscription) => {
      counts[subscription.plan.name] = (counts[subscription.plan.name] ?? 0) + 1;
      return counts;
    }, {});
    res.json({
      isDemoData: false,
      monthlyRevenue: [],
      clinicGrowth: [{ month: "Current", clinics: clinicCount }],
      appointmentVolume: [{ month: "Current", appointments: appointmentCount }],
      subscriptionMix: Object.entries(planCounts).map(([plan, count]) => ({ plan, count })),
    });
  }
);
