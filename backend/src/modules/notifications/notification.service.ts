import nodemailer from "nodemailer";
import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";

export async function createNotification(input: {
  userId?: string;
  clinicId?: string;
  channel: "EMAIL" | "SMS" | "WHATSAPP" | "IN_APP";
  title: string;
  message: string;
  recipient?: string;
  scheduledAt?: Date;
}) {
  if (input.userId) {
    const preference = await prisma.notificationPreference.findUnique({
      where: { userId: input.userId },
    });
    if (preference) {
      if (input.channel === "EMAIL" && !preference.emailEnabled) return null;
      if (input.channel === "SMS" && !preference.smsEnabled) return null;
      if (input.channel === "WHATSAPP" && !preference.whatsappEnabled) return null;
      if (input.channel === "IN_APP" && !preference.inAppEnabled) return null;
    }
  }
  return prisma.notification.create({
    data: {
      userId: input.userId,
      clinicId: input.clinicId,
      channel: input.channel,
      title: input.title,
      message: input.message,
      recipient: input.recipient,
      scheduledAt: input.scheduledAt,
      status: "PENDING",
    },
  });
}

export async function sendEmailNotification(
  recipient: string,
  subject: string,
  message: string
) {
  if (!env.SMTP_HOST || !env.SMTP_PORT || !env.FROM_EMAIL) {
    return { sent: false, reason: "SMTP_NOT_CONFIGURED" };
  }
  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: env.SMTP_USER
      ? { user: env.SMTP_USER, pass: env.SMTP_PASS }
      : undefined,
  });
  await transporter.sendMail({
    from: env.FROM_EMAIL,
    to: recipient,
    subject,
    text: message,
  });
  return { sent: true };
}
