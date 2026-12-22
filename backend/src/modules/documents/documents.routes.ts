import { Router, type Request } from "express";
import multer from "multer";
import { mkdir, writeFile, readFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { env } from "../../config/env.js";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth } from "../../middleware/auth.js";
import { HttpError } from "../../middleware/errors.js";

export const documentsRouter = Router();

const allowedTypes = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_BYTES, files: 1 },
  fileFilter: (_req, file, callback) => {
    callback(null, allowedTypes.has(file.mimetype));
  },
});

async function requireTenantAccess(req: Request, clinicId: string) {
  if (req.authUser!.platformRole === "SUPER_ADMIN") {
    return;
  }
  const membership = await prisma.clinicMember.findFirst({
    where: { userId: req.authUser!.id, clinicId, status: "ACTIVE" },
  });
  if (!membership) {
    throw new HttpError(403, "You do not have access to this clinic.", "FORBIDDEN");
  }
}

documentsRouter.post(
  "/documents",
  requireAuth,
  upload.single("file"),
  async (req, res) => {
    const input = z.object({
      clinicId: z.string().uuid(),
      clinicPatientId: z.string().uuid().optional(),
      type: z.enum([
        "MEDICAL_REPORT",
        "PRESCRIPTION",
        "INVOICE",
        "CLINIC_DOCUMENT",
        "PROFILE_IMAGE",
        "OTHER",
      ]),
    }).parse(req.body);
    await requireTenantAccess(req, input.clinicId);
    if (!req.file) {
      throw new HttpError(400, "A PDF or image file is required.", "FILE_REQUIRED");
    }

    const storageRoot = path.resolve(process.cwd(), env.PRIVATE_STORAGE_DIR);
    await mkdir(storageRoot, { recursive: true, mode: 0o700 });
    const storageKey = `${randomBytes(24).toString("hex")}-${path.basename(req.file.originalname)}`;
    await writeFile(path.join(storageRoot, storageKey), req.file.buffer, { mode: 0o600 });

    const document = await prisma.uploadedDocument.create({
      data: {
        clinicId: input.clinicId,
        clinicPatientId: input.clinicPatientId,
        uploadedByUserId: req.authUser!.id,
        type: input.type,
        fileName: req.file.originalname,
        contentType: req.file.mimetype,
        sizeBytes: req.file.size,
        storageKey,
        isPrivate: true,
      },
    });
    await prisma.auditLog.create({
      data: {
        actorUserId: req.authUser!.id,
        clinicId: input.clinicId,
        action: "DOCUMENT_UPLOADED",
        entityType: "UploadedDocument",
        entityId: document.id,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      },
    });
    res.status(201).json({
      id: document.id,
      fileName: document.fileName,
      contentType: document.contentType,
      sizeBytes: document.sizeBytes,
      type: document.type,
      createdAt: document.createdAt.toISOString(),
    });
  }
);

documentsRouter.get("/documents", requireAuth, async (req, res) => {
  const clinicId = typeof req.query.clinicId === "string" ? req.query.clinicId : undefined;
  if (!clinicId) throw new HttpError(400, "A clinic is required.", "CLINIC_REQUIRED");
  await requireTenantAccess(req, clinicId);
  const documents = await prisma.uploadedDocument.findMany({
    where: {
      clinicId,
      deletedAt: null,
      ...(typeof req.query.patientId === "string"
        ? { clinicPatientId: req.query.patientId }
        : {}),
    },
    orderBy: { createdAt: "desc" },
  });
  res.json(documents.map((document) => ({
    id: document.id,
    fileName: document.fileName,
    contentType: document.contentType,
    sizeBytes: document.sizeBytes,
    type: document.type,
    createdAt: document.createdAt.toISOString(),
  })));
});

documentsRouter.get("/documents/:documentId/download", requireAuth, async (req, res) => {
  const document = await prisma.uploadedDocument.findUnique({
    where: { id: String(req.params.documentId) },
  });
  if (!document || document.deletedAt) {
    throw new HttpError(404, "Document not found.", "NOT_FOUND");
  }
  await requireTenantAccess(req, document.clinicId);
  const storageRoot = path.resolve(process.cwd(), env.PRIVATE_STORAGE_DIR);
  const filePath = path.join(storageRoot, document.storageKey);
  const buffer = await readFile(filePath).catch(() => null);
  if (!buffer) throw new HttpError(404, "Stored document not found.", "NOT_FOUND");

  await prisma.auditLog.create({
    data: {
      actorUserId: req.authUser!.id,
      clinicId: document.clinicId,
      action: "DOCUMENT_DOWNLOADED",
      entityType: "UploadedDocument",
      entityId: document.id,
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
    },
  });
  res.setHeader("Content-Type", document.contentType);
  res.setHeader("Content-Disposition", `inline; filename="${document.fileName}"`);
  res.send(buffer);
});

documentsRouter.delete("/documents/:documentId", requireAuth, async (req, res) => {
  const document = await prisma.uploadedDocument.findUnique({
    where: { id: String(req.params.documentId) },
  });
  if (!document || document.deletedAt) {
    throw new HttpError(404, "Document not found.", "NOT_FOUND");
  }
  await requireTenantAccess(req, document.clinicId);
  await prisma.uploadedDocument.update({
    where: { id: document.id },
    data: { deletedAt: new Date() },
  });
  const storageRoot = path.resolve(process.cwd(), env.PRIVATE_STORAGE_DIR);
  await unlink(path.join(storageRoot, document.storageKey)).catch(() => undefined);
  res.status(204).end();
});
