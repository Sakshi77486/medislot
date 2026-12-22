import { Router } from "express";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requirePlatformRole } from "../../middleware/auth.js";
import { HttpError } from "../../middleware/errors.js";

export const notificationsRouter = Router();

notificationsRouter.get("/notifications", requireAuth, async (req, res) => {
  const notifications = await prisma.notification.findMany({
    where: {
      OR: [
        { userId: req.authUser!.id },
        { userId: null },
      ],
      ...(typeof req.query.clinicId === "string"
        ? { clinicId: String(req.query.clinicId) }
        : {}),
    },
    orderBy: { createdAt: "desc" },
  });
  res.json(notifications.map((notification) => ({
    id: notification.id,
    recipientRole: "ALL",
    recipientId: notification.userId ?? undefined,
    clinicId: notification.clinicId ?? undefined,
    title: notification.title,
    message: notification.message,
    type: notification.channel,
    isRead: Boolean(notification.readAt),
    createdAt: notification.createdAt.toISOString(),
  })));
});

notificationsRouter.patch("/notifications/:notificationId/read", requireAuth, async (req, res) => {
  const notification = await prisma.notification.findUnique({
    where: { id: String(req.params.notificationId) },
  });
  if (!notification) throw new HttpError(404, "Notification not found.", "NOT_FOUND");
  await prisma.notification.update({
    where: { id: notification.id },
    data: { readAt: new Date(), status: "READ" },
  });
  res.status(204).end();
});

notificationsRouter.get(
  "/super-admin/audit-logs",
  requireAuth,
  requirePlatformRole("SUPER_ADMIN"),
  async (_req, res) => {
    const logs = await prisma.auditLog.findMany({
      include: { actor: true, clinic: true },
      orderBy: { createdAt: "desc" },
      take: 500,
    });
    res.json(logs.map((log) => ({
      id: log.id,
      actorName: log.actor?.name ?? "System",
      actorRole: log.actor?.platformRole === "SUPER_ADMIN" ? "SUPER_ADMIN" : "USER",
      action: log.action,
      entity: log.entityType,
      entityId: log.entityId ?? "",
      clinicId: log.clinicId ?? undefined,
      clinicName: log.clinic?.name ?? "",
      timestamp: log.createdAt.toISOString(),
      ipAddress: log.ipAddress ?? "",
    })));
  }
);
