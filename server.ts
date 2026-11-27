import 'dotenv/config';
import express, { Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  addDirectorShareholder,
  checkNameAvailability,
  createApplication,
  createNameReservation,
  decideNameReservation,
  getAdminOverview,
  getApplicationDetails,
  getDocumentById,
  getOfficerQueue,
  getPublicOverview,
  getUserApplications,
  getUserNotifications,
  getUserReservations,
  markNotificationRead,
  performOfficerApplicationAction,
  removeDirectorShareholder,
  saveUploadedDocument,
  submitApplication,
  updateApplicationDraft,
  updateSystemConfig,
  updateUserProfile,
  updateUserRole,
  verifyDocumentByOfficer,
} from './src/db/repository.ts';
import { AuthRequest, requireAuth, requireRole } from './src/middleware/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '4mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
});

const KRA_PIN_REGEX = /^[AP]\d{9}[A-Z]$/i;
const VALID_ENTITY_TYPES = new Set([
  'Private Limited Company',
  'Sole Proprietorship',
  'Partnership',
  'Limited Liability Partnership',
]);

function validateFileMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4) return false;
  if (mimeType === 'application/pdf') {
    return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  }
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  return false;
}

// Public endpoints
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'BizRegister Kenya API' });
});

app.get('/api/public/overview', async (_req: Request, res: Response) => {
  try {
    const overview = await getPublicOverview();
    res.json(overview);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to load public overview';
    res.status(500).json({ error: msg });
  }
});

app.get('/api/public/name-check', async (req: Request, res: Response) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    if (!q.trim() || q.trim().length < 2) {
      return res.status(400).json({ error: 'Enter at least 2 characters to check name availability.' });
    }
    const result = await checkNameAvailability(q);
    res.json(result);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Name search failed';
    res.status(500).json({ error: msg });
  }
});

// Authenticated user profile
app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
  res.json({ user: req.dbUser });
});

app.put('/api/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { fullName, nationalId, kraPin, phone, postalAddress, county } = req.body || {};
    if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
      return res.status(400).json({ error: 'Full legal name is required.' });
    }
    if (kraPin && typeof kraPin === 'string' && kraPin.trim() && !KRA_PIN_REGEX.test(kraPin.trim())) {
      return res.status(400).json({
        error: 'Invalid KRA PIN format. Expected 11 characters such as A001234567Z.',
      });
    }

    const updated = await updateUserProfile(req.dbUser!.id, {
      fullName: fullName.trim(),
      nationalId: String(nationalId || '').trim(),
      kraPin: String(kraPin || '').trim(),
      phone: String(phone || '').trim(),
      postalAddress: String(postalAddress || '').trim(),
      county: String(county || 'Nairobi').trim(),
    });
    res.json({ user: updated });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Profile update failed';
    res.status(500).json({ error: msg });
  }
});

// Name Reservations
app.get('/api/reservations', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const items = await getUserReservations(req.dbUser!.id);
    res.json({ reservations: items });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to fetch reservations';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/reservations', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { proposedName, alternativeName1, alternativeName2, entityType } = req.body || {};
    if (!proposedName || typeof proposedName !== 'string' || proposedName.trim().length < 3) {
      return res.status(400).json({ error: 'Proposed business name must be at least 3 characters.' });
    }
    if (!VALID_ENTITY_TYPES.has(entityType)) {
      return res.status(400).json({ error: 'Select a valid business entity type.' });
    }

    const result = await createNameReservation(req.dbUser!.id, {
      proposedName,
      alternativeName1,
      alternativeName2,
      entityType,
    });

    if (result.conflict) {
      return res.status(409).json({
        error: 'This exact business name is already registered or reserved. Choose a more distinctive name.',
      });
    }
    res.status(201).json({ reservation: result.reservation });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Name reservation failed';
    res.status(500).json({ error: msg });
  }
});

// Applicant Applications
app.get('/api/applications', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const items = await getUserApplications(req.dbUser!.id);
    res.json({ applications: items });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to load applications';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/applications', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const {
      reservationId,
      businessName,
      entityType,
      businessActivity,
      county,
      subCounty,
      physicalAddress,
      postalAddress,
      email,
      phone,
      shareCapitalKes,
    } = req.body || {};

    if (!businessName || typeof businessName !== 'string' || businessName.trim().length < 3) {
      return res.status(400).json({ error: 'Business name is required (minimum 3 characters).' });
    }
    if (!VALID_ENTITY_TYPES.has(entityType)) {
      return res.status(400).json({ error: 'Select a valid business entity type.' });
    }
    if (!businessActivity || typeof businessActivity !== 'string' || businessActivity.trim().length < 5) {
      return res.status(400).json({ error: 'Describe the principal business activity.' });
    }
    if (!county || !physicalAddress || !email || !phone) {
      return res.status(400).json({ error: 'County, physical address, email, and phone are required.' });
    }

    const created = await createApplication(
      req.dbUser!.id,
      req.dbUser!.fullName || req.dbUser!.email,
      {
        reservationId: reservationId ? Number(reservationId) : null,
        businessName,
        entityType,
        businessActivity,
        county,
        subCounty: subCounty || '',
        physicalAddress,
        postalAddress: postalAddress || '',
        email,
        phone,
        shareCapitalKes: Number(shareCapitalKes) || 100000,
      }
    );
    res.status(201).json({ application: created });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to create application';
    res.status(500).json({ error: msg });
  }
});

app.get('/api/applications/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const appId = Number(req.params.id);
    if (!Number.isInteger(appId) || appId <= 0) {
      return res.status(400).json({ error: 'Invalid application ID.' });
    }
    const details = await getApplicationDetails(appId);
    if (!details) {
      return res.status(404).json({ error: 'Application not found.' });
    }

    const isOwner = details.application.userId === req.dbUser!.id;
    const isStaff = req.dbUser!.role === 'officer' || req.dbUser!.role === 'admin';
    if (!isOwner && !isStaff) {
      return res.status(403).json({ error: 'Forbidden: You cannot access this application.' });
    }

    res.json(details);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to load application details';
    res.status(500).json({ error: msg });
  }
});

app.put('/api/applications/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const appId = Number(req.params.id);
    const details = await getApplicationDetails(appId);
    if (!details) return res.status(404).json({ error: 'Application not found.' });
    if (details.application.userId !== req.dbUser!.id) {
      return res.status(403).json({ error: 'Forbidden: Only the applicant can edit this draft.' });
    }
    if (!['draft', 'correction_requested'].includes(details.application.status)) {
      return res.status(400).json({ error: 'Submitted applications cannot be edited unless corrections are requested.' });
    }

    const { businessActivity, county, subCounty, physicalAddress, postalAddress, email, phone, shareCapitalKes } =
      req.body || {};

    const updated = await updateApplicationDraft(appId, {
      businessActivity,
      county,
      subCounty,
      physicalAddress,
      postalAddress,
      email,
      phone,
      shareCapitalKes: shareCapitalKes !== undefined ? Number(shareCapitalKes) : undefined,
    });
    res.json({ application: updated });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to update application';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/applications/:id/directors', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const appId = Number(req.params.id);
    const details = await getApplicationDetails(appId);
    if (!details) return res.status(404).json({ error: 'Application not found.' });
    if (details.application.userId !== req.dbUser!.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (!['draft', 'correction_requested'].includes(details.application.status)) {
      return res.status(400).json({ error: 'Cannot modify directors after submission.' });
    }

    const { fullName, roleType, idType, idNumber, kraPin, nationality, sharesCount, sharePercentage, email, phone } =
      req.body || {};

    if (!fullName || !roleType || !idNumber || !kraPin || !email || !phone) {
      return res.status(400).json({ error: 'All director/shareholder identification fields are required.' });
    }
    if (!KRA_PIN_REGEX.test(String(kraPin).trim())) {
      return res.status(400).json({
        error: 'Invalid KRA PIN format. Expected 11 characters such as A001234567Z.',
      });
    }

    const pct = Number(sharePercentage) || 0;
    const currentPct = details.directors.reduce((sum, d) => sum + d.sharePercentage, 0);
    if (pct < 0 || pct > 100 || currentPct + pct > 100) {
      return res.status(400).json({
        error: `Shareholding percentage cannot exceed 100% total (currently allocated: ${currentPct}%).`,
      });
    }

    const added = await addDirectorShareholder(appId, {
      fullName,
      roleType,
      idType: idType || 'National ID',
      idNumber,
      kraPin,
      nationality: nationality || 'Kenyan',
      sharesCount: Number(sharesCount) || 0,
      sharePercentage: pct,
      email,
      phone,
    });
    res.status(201).json({ director: added });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to add director';
    res.status(500).json({ error: msg });
  }
});

app.delete('/api/applications/:id/directors/:directorId', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const appId = Number(req.params.id);
    const directorId = Number(req.params.directorId);
    const details = await getApplicationDetails(appId);
    if (!details) return res.status(404).json({ error: 'Application not found.' });
    if (details.application.userId !== req.dbUser!.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (!['draft', 'correction_requested'].includes(details.application.status)) {
      return res.status(400).json({ error: 'Cannot remove directors after submission.' });
    }

    await removeDirectorShareholder(appId, directorId);
    res.json({ deleted: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to remove director';
    res.status(500).json({ error: msg });
  }
});

app.post(
  '/api/applications/:id/documents',
  requireAuth,
  upload.single('file'),
  async (req: AuthRequest, res: Response) => {
    try {
      const appId = Number(req.params.id);
      const details = await getApplicationDetails(appId);
      if (!details) return res.status(404).json({ error: 'Application not found.' });
      if (details.application.userId !== req.dbUser!.id) {
        return res.status(403).json({ error: 'Forbidden' });
      }
      if (!['draft', 'correction_requested'].includes(details.application.status)) {
        return res.status(400).json({ error: 'Documents can only be uploaded in draft or correction stage.' });
      }

      const file = req.file;
      const docType = typeof req.body?.docType === 'string' ? req.body.docType.trim() : '';
      if (!file) {
        return res.status(400).json({ error: 'Attach a PDF, PNG, or JPG document file (max 2 MB).' });
      }
      if (!docType) {
        return res.status(400).json({ error: 'Select the statutory document category.' });
      }

      const allowedMimes = new Set(['application/pdf', 'image/png', 'image/jpeg']);
      if (!allowedMimes.has(file.mimetype)) {
        return res.status(400).json({
          error: 'Unsupported file format. Automated validation accepts PDF, PNG, or JPEG files only.',
        });
      }
      if (!validateFileMagicBytes(file.buffer, file.mimetype)) {
        return res.status(400).json({
          error: 'File content failed automated integrity verification. Please upload an authentic PDF, PNG, or JPEG.',
        });
      }

      const saved = await saveUploadedDocument({
        applicationId: appId,
        uploadedByUserId: req.dbUser!.id,
        docType,
        fileName: path.basename(file.originalname),
        mimeType: file.mimetype,
        fileSizeBytes: file.size,
        fileDataBase64: file.buffer.toString('base64'),
        validationNotes: `Automated validation passed (${file.mimetype}, ${Math.round(file.size / 1024)} KB).`,
      });

      res.status(201).json({ document: saved });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Document upload failed';
      res.status(500).json({ error: msg });
    }
  }
);

app.get('/api/documents/:docId/download', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const docId = Number(req.params.docId);
    const doc = await getDocumentById(docId);
    if (!doc) return res.status(404).json({ error: 'Document not found.' });

    const details = await getApplicationDetails(doc.applicationId);
    const isOwner = details?.application.userId === req.dbUser!.id;
    const isStaff = req.dbUser!.role === 'officer' || req.dbUser!.role === 'admin';
    if (!isOwner && !isStaff) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const buffer = Buffer.from(doc.fileDataBase64, 'base64');
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${doc.fileName.replace(/["\r\n]/g, '')}"`);
    res.send(buffer);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to retrieve document';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/applications/:id/submit', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const appId = Number(req.params.id);
    const details = await getApplicationDetails(appId);
    if (!details) return res.status(404).json({ error: 'Application not found.' });
    if (details.application.userId !== req.dbUser!.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (!['draft', 'correction_requested'].includes(details.application.status)) {
      return res.status(400).json({ error: 'Application has already been submitted.' });
    }
    if (details.directors.length === 0) {
      return res.status(400).json({
        error: 'Add at least one Director, Partner, or Proprietor before submitting.',
      });
    }
    if (details.documents.length === 0) {
      return res.status(400).json({
        error: 'Upload at least one supporting identification document before submitting.',
      });
    }

    const submitted = await submitApplication(appId, req.dbUser!);
    res.json({ application: submitted });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Application submission failed';
    res.status(500).json({ error: msg });
  }
});

// Notifications
app.get('/api/notifications', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const items = await getUserNotifications(req.dbUser!.id);
    res.json({ notifications: items });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to fetch notifications';
    res.status(500).json({ error: msg });
  }
});

app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const notifId = Number(req.params.id);
    const updated = await markNotificationRead(notifId, req.dbUser!.id);
    res.json({ notification: updated });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to mark notification read';
    res.status(500).json({ error: msg });
  }
});

// Government Officer Module
app.get(
  '/api/officer/queue',
  requireAuth,
  requireRole(['officer', 'admin']),
  async (_req: AuthRequest, res: Response) => {
    try {
      const queue = await getOfficerQueue();
      res.json(queue);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to load officer queue';
      res.status(500).json({ error: msg });
    }
  }
);

app.post(
  '/api/officer/reservations/:id/decision',
  requireAuth,
  requireRole(['officer', 'admin']),
  async (req: AuthRequest, res: Response) => {
    try {
      const resId = Number(req.params.id);
      const { decision, notes } = req.body || {};
      if (!['reserved', 'rejected'].includes(decision)) {
        return res.status(400).json({ error: 'Invalid reservation decision.' });
      }
      if (decision === 'rejected' && (!notes || !String(notes).trim())) {
        return res.status(400).json({ error: 'Provide a reason when rejecting a business name.' });
      }
      const updated = await decideNameReservation(resId, req.dbUser!, decision, String(notes || ''));
      res.json({ reservation: updated });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to update reservation';
      res.status(500).json({ error: msg });
    }
  }
);

app.post(
  '/api/officer/documents/:docId/verify',
  requireAuth,
  requireRole(['officer', 'admin']),
  async (req: AuthRequest, res: Response) => {
    try {
      const docId = Number(req.params.docId);
      const { status, notes } = req.body || {};
      if (!['verified', 'rejected'].includes(status)) {
        return res.status(400).json({ error: 'Invalid verification status.' });
      }
      const updated = await verifyDocumentByOfficer(docId, req.dbUser!, status, String(notes || ''));
      res.json({ document: updated });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to verify document';
      res.status(500).json({ error: msg });
    }
  }
);

app.post(
  '/api/officer/applications/:id/action',
  requireAuth,
  requireRole(['officer', 'admin']),
  async (req: AuthRequest, res: Response) => {
    try {
      const appId = Number(req.params.id);
      const { action, remarks } = req.body || {};
      if (!['under_review', 'correction_requested', 'approved', 'rejected'].includes(action)) {
        return res.status(400).json({ error: 'Invalid officer action.' });
      }
      if (['correction_requested', 'rejected'].includes(action) && (!remarks || !String(remarks).trim())) {
        return res.status(400).json({
          error: 'Provide clear correction instructions or rejection reasons for the applicant.',
        });
      }

      const updated = await performOfficerApplicationAction(
        appId,
        req.dbUser!,
        action,
        String(remarks || '')
      );
      if (!updated) return res.status(404).json({ error: 'Application not found.' });
      res.json({ application: updated });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to process application action';
      res.status(500).json({ error: msg });
    }
  }
);

// System Administrator Module
app.get(
  '/api/admin/overview',
  requireAuth,
  requireRole(['admin']),
  async (_req: AuthRequest, res: Response) => {
    try {
      const overview = await getAdminOverview();
      res.json(overview);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to load admin overview';
      res.status(500).json({ error: msg });
    }
  }
);

app.patch(
  '/api/admin/users/:id/role',
  requireAuth,
  requireRole(['admin']),
  async (req: AuthRequest, res: Response) => {
    try {
      const targetId = Number(req.params.id);
      const { role } = req.body || {};
      if (!['applicant', 'officer', 'admin'].includes(role)) {
        return res.status(400).json({ error: 'Invalid role selected.' });
      }
      const updated = await updateUserRole(targetId, role);
      res.json({ user: updated });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to update user role';
      res.status(500).json({ error: msg });
    }
  }
);

app.put(
  '/api/admin/configs',
  requireAuth,
  requireRole(['admin']),
  async (req: AuthRequest, res: Response) => {
    try {
      const { configKey, configValue } = req.body || {};
      if (!configKey || configValue === undefined) {
        return res.status(400).json({ error: 'Configuration key and value are required.' });
      }
      const updated = await updateSystemConfig(String(configKey), String(configValue), req.dbUser!.id);
      res.json({ config: updated });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to update configuration';
      res.status(500).json({ error: msg });
    }
  }
);

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BizRegister Kenya server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
