import { Router, type Request } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireClinicRoles } from "../../middleware/auth.js";
import { HttpError } from "../../middleware/errors.js";
import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";
import PDFDocument from "pdfkit";
import { env } from "../../config/env.js";

export const billingRouter = Router();

const clinicStaffRoles = ["CLINIC_OWNER", "DOCTOR", "RECEPTIONIST"] as const;
const billingStaffRoles = ["CLINIC_OWNER", "RECEPTIONIST"] as const;

async function assertClinicAccess(
  clinicId: string,
  userId: string,
  isSuperAdmin: boolean,
  roles: readonly ("CLINIC_OWNER" | "DOCTOR" | "RECEPTIONIST")[] = clinicStaffRoles
) {
  if (isSuperAdmin) return;
  const membership = await prisma.clinicMember.findFirst({
    where: { clinicId, userId, status: "ACTIVE", role: { in: [...roles] } },
    select: { id: true },
  });
  if (!membership) throw new HttpError(403, "Clinic membership is required.", "FORBIDDEN");
}

async function assertInvoiceAccess(
  invoice: { clinicId: string; clinicPatientId: string },
  user: NonNullable<Express.Request["authUser"]>,
  roles: readonly ("CLINIC_OWNER" | "DOCTOR" | "RECEPTIONIST")[] = clinicStaffRoles
) {
  if (user.platformRole === "PATIENT") {
    const patientRecord = await prisma.clinicPatient.findFirst({
      where: {
        id: invoice.clinicPatientId,
        clinicId: invoice.clinicId,
        patient: { userId: user.id },
      },
      select: { id: true },
    });
    if (!patientRecord) {
      throw new HttpError(403, "You do not have permission to access this invoice.", "FORBIDDEN");
    }
    return;
  }
  await assertClinicAccess(
    invoice.clinicId,
    user.id,
    user.platformRole === "SUPER_ADMIN",
    roles
  );
}

billingRouter.get("/invoices", requireAuth, async (req, res) => {
  let clinicPatientIds: string[] | undefined;
  if (req.authUser!.platformRole === "PATIENT") {
    const profile = await prisma.patientProfile.findUnique({
      where: { userId: req.authUser!.id },
      select: { id: true },
    });
    if (!profile) return res.json([]);
    clinicPatientIds = (
      await prisma.clinicPatient.findMany({
        where: { patientProfileId: profile.id },
        select: { id: true },
      })
    ).map((patient) => patient.id);
  } else {
    const clinicId = typeof req.query.clinicId === "string" ? req.query.clinicId : undefined;
    if (!clinicId && req.authUser!.platformRole !== "SUPER_ADMIN") {
      throw new HttpError(400, "A clinic is required.", "CLINIC_REQUIRED");
    }
    if (clinicId) {
      await assertClinicAccess(
        clinicId,
        req.authUser!.id,
        req.authUser!.platformRole === "SUPER_ADMIN"
      );
    }
  }
  const invoices = await prisma.invoice.findMany({
    where: {
      ...(req.authUser!.platformRole === "PATIENT"
        ? { clinicPatientId: { in: clinicPatientIds } }
        : {}),
      ...(typeof req.query.clinicId === "string" ? { clinicId: req.query.clinicId } : {}),
    },
    include: {
      items: true,
      patient: { include: { patient: { include: { user: true } } } },
      clinic: true,
    },
    orderBy: { createdAt: "desc" },
  });
  res.json(invoices.map((invoice) => ({
    id: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    clinicId: invoice.clinicId,
    clinicName: invoice.clinic.name,
    patientId: invoice.clinicPatientId,
    patientName: invoice.patient.patient.user.name,
    patientNumber: invoice.patient.patientNumber,
    appointmentId: invoice.appointmentId ?? undefined,
    issueDate: (invoice.issuedAt ?? invoice.createdAt).toISOString().slice(0, 10),
    dueDate: invoice.dueAt?.toISOString().slice(0, 10),
    items: invoice.items.map((item) => ({
      id: item.id,
      description: item.description,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      total: Number(item.total),
    })),
    subtotal: Number(invoice.subtotal),
    taxPercent: 0,
    taxAmount: Number(invoice.taxAmount),
    discountAmount: Number(invoice.discount),
    totalAmount: Number(invoice.total),
    paidAmount: 0,
    status:
      invoice.status === "ISSUED" || invoice.status === "DRAFT"
        ? "PENDING"
        : invoice.status === "PARTIALLY_PAID"
          ? "PARTIAL"
          : invoice.status,
    isDemoData: false,
  })));
});

billingRouter.post(
  "/invoices",
  requireAuth,
  async (req, res) => {
    const input = z.object({
      clinicId: z.string().uuid(),
      patientId: z.string().uuid(),
      appointmentId: z.string().uuid().optional(),
      items: z.array(z.object({
        description: z.string().trim().min(1).max(200),
        quantity: z.number().int().positive(),
        unitPrice: z.number().min(0),
      })).min(1),
      taxPercent: z.number().min(0).max(100).default(0),
      discountAmount: z.number().min(0).default(0),
    }).parse(req.body);

    await assertClinicAccess(
      input.clinicId,
      req.authUser!.id,
      req.authUser!.platformRole === "SUPER_ADMIN",
      billingStaffRoles
    );
    const patient = await prisma.clinicPatient.findFirst({
      where: { id: input.patientId, clinicId: input.clinicId },
      select: { id: true },
    });
    if (!patient) throw new HttpError(404, "Patient not found in this clinic.", "NOT_FOUND");
    if (input.appointmentId) {
      const appointment = await prisma.appointment.findFirst({
        where: {
          id: input.appointmentId,
          clinicId: input.clinicId,
          clinicPatientId: input.patientId,
        },
        select: { id: true },
      });
      if (!appointment) {
        throw new HttpError(400, "Appointment does not match the clinic patient.", "INVALID_APPOINTMENT");
      }
    }

    const subtotal = input.items.reduce(
      (sum, item) => sum + item.quantity * item.unitPrice,
      0
    );
    const taxAmount = subtotal * input.taxPercent / 100;
    const total = Math.max(0, subtotal + taxAmount - input.discountAmount);

    const invoice = await prisma.invoice.create({
      data: {
        clinicId: input.clinicId,
        clinicPatientId: input.patientId,
        appointmentId: input.appointmentId,
        invoiceNumber: `INV-${Date.now().toString().slice(-10)}`,
        status: "ISSUED",
        subtotal,
        taxAmount,
        discount: input.discountAmount,
        total,
        issuedAt: new Date(),
        dueAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        items: {
          create: input.items.map((item) => ({
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            total: item.quantity * item.unitPrice,
          })),
        },
      },
      include: { items: true, patient: { include: { patient: { include: { user: true } } } }, clinic: true },
    });
    res.status(201).json({
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      clinicId: invoice.clinicId,
      clinicName: invoice.clinic.name,
      patientId: invoice.clinicPatientId,
      patientName: invoice.patient.patient.user.name,
      patientNumber: invoice.patient.patientNumber,
      appointmentId: invoice.appointmentId ?? undefined,
      issueDate: invoice.issuedAt?.toISOString().slice(0, 10),
      dueDate: invoice.dueAt?.toISOString().slice(0, 10),
      items: invoice.items,
      subtotal: Number(invoice.subtotal),
      taxAmount: Number(invoice.taxAmount),
      discountAmount: Number(invoice.discount),
      totalAmount: Number(invoice.total),
      paidAmount: 0,
      status: "PENDING",
      isDemoData: false,
    });
  }
);

billingRouter.get("/payments", requireAuth, async (req, res) => {
  const invoiceWhere: { clinicId?: string; clinicPatientId?: { in: string[] } } = {};
  if (req.authUser!.platformRole === "PATIENT") {
    const profile = await prisma.patientProfile.findUnique({
      where: { userId: req.authUser!.id },
      select: { id: true },
    });
    if (!profile) return res.json([]);
    invoiceWhere.clinicPatientId = {
      in: (
        await prisma.clinicPatient.findMany({
          where: { patientProfileId: profile.id },
          select: { id: true },
        })
      ).map((patient) => patient.id),
    };
  } else {
    const clinicId = typeof req.query.clinicId === "string" ? req.query.clinicId : undefined;
    if (!clinicId && req.authUser!.platformRole !== "SUPER_ADMIN") {
      throw new HttpError(400, "A clinic is required.", "CLINIC_REQUIRED");
    }
    if (clinicId) {
      await assertClinicAccess(
        clinicId,
        req.authUser!.id,
        req.authUser!.platformRole === "SUPER_ADMIN"
      );
      invoiceWhere.clinicId = clinicId;
    }
  }
  const accessibleInvoices = await prisma.invoice.findMany({
    where: {
      ...invoiceWhere,
      ...(typeof req.query.invoiceId === "string" ? { id: req.query.invoiceId } : {}),
    },
    select: { id: true },
  });
  const payments = await prisma.payment.findMany({
    where: {
      invoiceId: { in: accessibleInvoices.map((invoice) => invoice.id) },
    },
    include: { invoice: { include: { patient: { include: { patient: { include: { user: true } } } }, clinic: true } } },
    orderBy: { createdAt: "desc" },
  });
  res.json(payments.map((payment) => ({
    id: payment.id,
    paymentRef: payment.providerPaymentId ?? payment.id,
    clinicId: payment.invoice?.clinicId ?? "",
    clinicName: payment.invoice?.clinic.name ?? "",
    invoiceId: payment.invoiceId ?? "",
    invoiceNumber: payment.invoice?.invoiceNumber ?? "",
    patientId: payment.invoice?.clinicPatientId ?? "",
    patientName: payment.invoice?.patient.patient.user.name ?? "",
    type: "CLINIC_BILLING",
    amount: Number(payment.amount),
    method: payment.method,
    status: payment.status === "SUCCESS" ? "SUCCEEDED" : payment.status,
    providerReference: payment.providerPaymentId ?? undefined,
    paidAt: payment.paidAt?.toISOString(),
    isSimulatedDemo: false,
  })));
});

billingRouter.post("/payments", requireAuth, async (req, res) => {
  const input = z.object({
    invoiceId: z.string().uuid(),
    amount: z.number().positive(),
    method: z.enum(["CASH", "UPI", "CARD", "NET_BANKING", "RAZORPAY", "OTHER"]),
  }).parse(req.body);
  const invoice = await prisma.invoice.findUnique({ where: { id: input.invoiceId } });
  if (!invoice) throw new HttpError(404, "Invoice not found.", "NOT_FOUND");
  await assertInvoiceAccess(invoice, req.authUser!, billingStaffRoles);
  const payment = await prisma.$transaction(async (tx) => {
    const created = await tx.payment.create({
      data: {
        invoiceId: invoice.id,
        amount: input.amount,
        method: input.method,
        status: "SUCCESS",
        paidAt: new Date(),
      },
    });
    const priorPayments = await tx.payment.aggregate({
      where: { invoiceId: invoice.id, status: "SUCCESS" },
      _sum: { amount: true },
    });
    const paidAmount = Number(priorPayments._sum.amount ?? 0);
    await tx.invoice.update({
      where: { id: invoice.id },
      data: {
        paidAt: paidAmount >= Number(invoice.total) ? new Date() : null,
        status: paidAmount >= Number(invoice.total)
          ? "PAID"
          : paidAmount > 0
            ? "PARTIALLY_PAID"
            : "ISSUED",
      },
    });
    return created;
  });
  res.status(201).json({
    payment: { id: payment.id, amount: Number(payment.amount), status: "SUCCEEDED", isSimulatedDemo: false },
  });
});

billingRouter.post("/payments/razorpay/order", requireAuth, async (req, res) => {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    throw new HttpError(503, "Razorpay is not configured.", "PROVIDER_NOT_CONFIGURED");
  }
  const input = z.object({
    invoiceId: z.string().uuid(),
  }).parse(req.body);
  const invoice = await prisma.invoice.findUnique({ where: { id: input.invoiceId } });
  if (!invoice) throw new HttpError(404, "Invoice not found.", "NOT_FOUND");
  await assertInvoiceAccess(invoice, req.authUser!);
  if (invoice.status === "PAID") {
    throw new HttpError(409, "Invoice is already paid.", "INVOICE_ALREADY_PAID");
  }

  const razorpay = new Razorpay({
    key_id: env.RAZORPAY_KEY_ID,
    key_secret: env.RAZORPAY_KEY_SECRET,
  });
  const order = await razorpay.orders.create({
    amount: Math.round(Number(invoice.total) * 100),
    currency: invoice.currency,
    receipt: invoice.invoiceNumber,
    notes: { invoiceId: invoice.id, clinicId: invoice.clinicId },
  });
  await prisma.payment.create({
    data: {
      invoiceId: invoice.id,
      amount: invoice.total,
      method: "RAZORPAY",
      status: "CREATED",
      provider: "RAZORPAY",
      providerOrderId: String(order.id),
      idempotencyKey: `razorpay-order-${String(order.id)}`,
    },
  });
  res.status(201).json({
    keyId: env.RAZORPAY_KEY_ID,
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
  });
});

billingRouter.post("/payments/razorpay/verify", requireAuth, async (req, res) => {
  if (!env.RAZORPAY_KEY_SECRET) {
    throw new HttpError(503, "Razorpay is not configured.", "PROVIDER_NOT_CONFIGURED");
  }
  const input = z.object({
    orderId: z.string().min(1),
    paymentId: z.string().min(1),
    signature: z.string().min(1),
  }).parse(req.body);
  const expected = createHmac("sha256", env.RAZORPAY_KEY_SECRET)
    .update(`${input.orderId}|${input.paymentId}`)
    .digest("hex");
  if (expected.length !== input.signature.length ||
      !timingSafeEqual(Buffer.from(expected), Buffer.from(input.signature))) {
    throw new HttpError(400, "Razorpay payment signature is invalid.", "INVALID_PAYMENT_SIGNATURE");
  }

  const payment = await prisma.payment.findUnique({
    where: { providerOrderId: input.orderId },
  });
  if (!payment) throw new HttpError(404, "Razorpay order not found.", "NOT_FOUND");
  if (!payment.invoiceId) throw new HttpError(400, "Payment is not linked to an invoice.", "INVALID_PAYMENT");
  const invoice = await prisma.invoice.findUnique({ where: { id: payment.invoiceId } });
  if (!invoice) throw new HttpError(404, "Invoice not found.", "NOT_FOUND");
  await assertInvoiceAccess(invoice, req.authUser!);
  if (payment.status === "SUCCESS") {
    res.json({ success: true, duplicate: true, paymentId: payment.providerPaymentId });
    return;
  }
  const updated = await prisma.payment.update({
    where: { id: payment.id },
    data: {
      status: "SUCCESS",
      providerPaymentId: input.paymentId,
      paidAt: new Date(),
    },
  });
  await prisma.invoice.update({
    where: { id: invoice.id },
    data: { status: "PAID", paidAt: new Date() },
  });
  res.json({ success: true, duplicate: false, paymentId: updated.providerPaymentId });
});

billingRouter.post("/payments/razorpay/webhook", async (req, res) => {
  if (!env.RAZORPAY_WEBHOOK_SECRET) {
    throw new HttpError(503, "Razorpay webhook is not configured.", "PROVIDER_NOT_CONFIGURED");
  }
  const signature = String(req.headers["x-razorpay-signature"] ?? "");
  const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
  if (!rawBody) throw new HttpError(400, "Missing webhook payload.", "INVALID_WEBHOOK");
  const expected = createHmac("sha256", env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest("hex");
  if (expected.length !== signature.length ||
      !timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) {
    throw new HttpError(400, "Razorpay webhook signature is invalid.", "INVALID_WEBHOOK");
  }

  const payload = req.body as {
    event?: string;
    payload?: {
      payment?: { entity?: { id?: string; order_id?: string; status?: string } };
    };
  };
  if (payload.event === "payment.captured") {
    const entity = payload.payload?.payment?.entity;
    if (entity?.order_id && entity.id) {
      await prisma.payment.updateMany({
        where: { providerOrderId: entity.order_id },
        data: {
          status: "SUCCESS",
          providerPaymentId: entity.id,
          paidAt: new Date(),
        },
      });
      const payment = await prisma.payment.findUnique({
        where: { providerOrderId: entity.order_id },
      });
      if (payment?.invoiceId) {
        await prisma.invoice.update({
          where: { id: payment.invoiceId },
          data: { status: "PAID", paidAt: new Date() },
        });
      }
    }
  }
  res.json({ success: true });
});

billingRouter.get("/invoices/:invoiceId/pdf", requireAuth, async (req, res) => {
  const invoice = await prisma.invoice.findUnique({
    where: { id: String(req.params.invoiceId) },
    include: {
      items: true,
      patient: { include: { patient: { include: { user: true } } } },
      clinic: true,
    },
  });
  if (!invoice) throw new HttpError(404, "Invoice not found.", "NOT_FOUND");
  await assertInvoiceAccess(invoice, req.authUser!);

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="${invoice.invoiceNumber}.pdf"`);
  const document = new PDFDocument({ margin: 50 });
  document.pipe(res);
  document.fontSize(20).text(invoice.clinic.name, { align: "center" });
  document.moveDown();
  document.fontSize(12).text(`Invoice: ${invoice.invoiceNumber}`);
  document.text(`Patient: ${invoice.patient.patient.user.name}`);
  document.text(`Status: ${invoice.status}`);
  document.moveDown();
  for (const item of invoice.items) {
    document.text(`${item.description} x ${item.quantity} - INR ${Number(item.total).toFixed(2)}`);
  }
  document.moveDown();
  document.fontSize(14).text(`Total: INR ${Number(invoice.total).toFixed(2)}`);
  document.end();
});
