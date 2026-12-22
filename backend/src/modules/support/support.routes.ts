import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requirePlatformRole } from "../../middleware/auth.js";
import { HttpError } from "../../middleware/errors.js";

export const supportRouter = Router();

supportRouter.post("/support/tickets", requireAuth, async (req, res) => {
  const input = z.object({
    clinicId: z.string().uuid().optional(),
    subject: z.string().trim().min(3).max(200),
    description: z.string().trim().min(10).max(5000),
    priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
  }).parse(req.body);
  const ticket = await prisma.supportTicket.create({
    data: {
      userId: req.authUser!.id,
      clinicId: input.clinicId,
      subject: input.subject,
      description: input.description,
      priority: input.priority,
    },
  });
  res.status(201).json(ticket);
});

supportRouter.get("/support/tickets", requireAuth, async (req, res) => {
  const tickets = req.authUser!.platformRole === "SUPER_ADMIN"
    ? await prisma.supportTicket.findMany({ orderBy: { createdAt: "desc" }, take: 500 })
    : await prisma.supportTicket.findMany({
        where: { userId: req.authUser!.id },
        orderBy: { createdAt: "desc" },
      });
  res.json(tickets);
});

supportRouter.patch(
  "/admin/support/tickets/:ticketId",
  requireAuth,
  requirePlatformRole("SUPER_ADMIN"),
  async (req, res) => {
    const input = z.object({
      status: z.enum(["OPEN", "IN_PROGRESS", "WAITING_ON_USER", "RESOLVED", "CLOSED"]).optional(),
      priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional(),
      assignedTo: z.string().uuid().optional(),
    }).parse(req.body);
    const ticket = await prisma.supportTicket.findUnique({
      where: { id: String(req.params.ticketId) },
    });
    if (!ticket) throw new HttpError(404, "Support ticket not found.", "NOT_FOUND");
    const updated = await prisma.supportTicket.update({
      where: { id: ticket.id },
      data: input,
    });
    res.json(updated);
  }
);
