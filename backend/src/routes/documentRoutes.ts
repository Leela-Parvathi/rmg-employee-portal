import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import { DocumentType, UserType } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { authenticate } from '../middleware/authenticate';
import { requireSelfOrAdminRmg } from '../middleware/authorize';
import { uploadDocument } from '../middleware/upload';
import { deleteFromStorage, resolveStoragePath } from '../services/storageService';
import { recordAudit } from '../utils/audit';
import { AppError } from '../middleware/errorHandler';

const router = Router();
router.use(authenticate);

// Upload resume or certificate for an employee (single active resume rule)
router.post(
  '/employees/:id/upload',
  requireSelfOrAdminRmg('id'),
  uploadDocument.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        throw new AppError(400, 'File is required');
      }

      const rawType = String(req.body.documentType || 'RESUME').toUpperCase();
      if (rawType !== DocumentType.RESUME && rawType !== DocumentType.CERTIFICATE) {
        throw new AppError(400, 'documentType must be RESUME or CERTIFICATE');
      }
      const documentType = rawType as DocumentType;

      const emp = await prisma.employee.findUnique({ where: { id: String(req.params.id) } });
      if (!emp) {
        throw new AppError(404, 'Employee not found');
      }

      const storageKey = `db:${crypto.randomUUID()}`;

      const doc = await prisma.$transaction(async (tx) => {
        // Single active resume rule: mark previous resumes inactive while keeping them stored
        if (documentType === DocumentType.RESUME) {
          await tx.employeeDocument.updateMany({
            where: {
              employeeId: emp.id,
              documentType: DocumentType.RESUME,
              isActive: true,
            },
            data: { isActive: false },
          });
        }

        const created = await tx.employeeDocument.create({
          data: {
            employeeId: emp.id,
            documentType,
            fileName: req.file!.originalname,
            storageKey,
            mimeType: req.file!.mimetype,
            fileSize: req.file!.size,
            fileData: req.file!.buffer,
            isActive: true,
            uploadedById: req.user!.id,
          },
          select: {
            id: true,
            employeeId: true,
            documentType: true,
            fileName: true,
            storageKey: true,
            mimeType: true,
            fileSize: true,
            isActive: true,
            uploadedById: true,
            uploadedAt: true,
          },
        });

        await tx.employee.update({
          where: { id: emp.id },
          data: { lastProfileUpdatedAt: new Date() },
        });

        await recordAudit(
          {
            actorUserId: req.user!.id,
            action: 'UPLOAD_DOCUMENT',
            entityType: 'EmployeeDocument',
            entityId: created.id,
            newValue: {
              employeeId: emp.id,
              documentType,
              fileName: created.fileName,
            },
          },
          tx
        );

        return created;
      });

      res.status(201).json({ document: doc });
    } catch (err) {
      next(err);
    }
  }
);

// Authenticated download (owner or ADMIN_RMG only)
router.get('/:docId/download', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doc = await prisma.employeeDocument.findUnique({
      where: { id: String(req.params.docId) },
    });
    if (!doc) {
      throw new AppError(404, 'Document not found');
    }

    const isAdmin = req.user!.userType === UserType.ADMIN_RMG;
    const isOwner = req.user!.employeeId === doc.employeeId;
    if (!isAdmin && !isOwner) {
      throw new AppError(403, 'You do not have permission to access this document');
    }

    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${doc.fileName.replace(/"/g, '')}"`
    );

    if (doc.fileData) {
      res.send(Buffer.from(doc.fileData));
      return;
    }

    // Fallback for any legacy files stored on disk before DB storage was enabled
    const filePath = resolveStoragePath(doc.storageKey);
    if (!fs.existsSync(filePath)) {
      throw new AppError(404, 'Stored file not found');
    }
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    next(err);
  }
});

// Delete document (owner or ADMIN_RMG only)
router.delete('/:docId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doc = await prisma.employeeDocument.findUnique({
      where: { id: String(req.params.docId) },
    });
    if (!doc) {
      throw new AppError(404, 'Document not found');
    }

    const isAdmin = req.user!.userType === UserType.ADMIN_RMG;
    const isOwner = req.user!.employeeId === doc.employeeId;
    if (!isAdmin && !isOwner) {
      throw new AppError(403, 'You do not have permission to delete this document');
    }

    if (!doc.fileData && !doc.storageKey.startsWith('db:')) {
      await deleteFromStorage(doc.storageKey);
    }
    await prisma.employeeDocument.delete({ where: { id: doc.id } });

    await recordAudit({
      actorUserId: req.user!.id,
      action: 'DELETE_DOCUMENT',
      entityType: 'EmployeeDocument',
      entityId: doc.id,
      previousValue: {
        employeeId: doc.employeeId,
        documentType: doc.documentType,
        fileName: doc.fileName,
      },
    });

    res.json({ message: 'Document deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;
