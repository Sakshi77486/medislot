import { prisma } from "../../config/prisma.js";

export async function expirePendingAppointments() {
  const expired = await prisma.appointment.findMany({
    where: {
      status: "PENDING",
      expiresAt: { lt: new Date() },
    },
    select: { id: true },
  });

  if (expired.length === 0) return 0;

  await prisma.$transaction(async (tx) => {
    await tx.appointment.updateMany({
      where: { id: { in: expired.map((item) => item.id) }, status: "PENDING" },
      data: { status: "EXPIRED", expiresAt: null },
    });
    await tx.appointmentEvent.createMany({
      data: expired.map((item) => ({
        appointmentId: item.id,
        type: "EXPIRED" as const,
        metadata: { reason: "Pending reservation expired" },
      })),
    });
  });
  return expired.length;
}
