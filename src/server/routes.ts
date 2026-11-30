import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express, { Router } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { and, count, desc, eq, ilike, ne, or } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  appeals,
  auditLogs,
  candidateProfiles,
  companies,
  companyVerificationDocuments,
  consentRecords,
  fraudReports,
  hrProfiles,
  notifications,
  offerLetters,
  salaryRecords,
  suspiciousEntityRecords,
  users,
  verificationResults,
} from '../db/schema.ts';
import {
  createNotification,
  hashPassword,
  optionalAuth,
  recordAuditLog,
  requireAuth,
  requireRole,
  signAuthToken,
  verifyPassword,
  type AuthRequest,
  type UserRole,
} from './auth.ts';
import { generateDemoSampleOfferPdf } from './samplePdf.ts';
import {
  DEMO_ACCOUNTS,
  DEMO_PASSWORD,
  ensureDemoDataSeeded,
} from './seed.ts';
import {
  isValidPdfBuffer,
  processAndVerifyOffer,
} from './verificationEngine.ts';
import { runOfferTrustChat } from './geminiChat.ts';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB limit
  },
});

const COMPANY_DOCS_DIR = path.resolve(process.cwd(), 'uploads', 'company_docs');
const FRAUD_EVIDENCE_DIR = path.resolve(
  process.cwd(),
  'uploads',
  'fraud_evidence'
);

function saveSafeBuffer(baseDir: string, fileName: string, buffer: Buffer): string {
  fs.mkdirSync(baseDir, { recursive: true });
  const safeName = `${crypto.randomUUID()}_${path
    .basename(fileName)
    .replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const resolved = path.resolve(baseDir, safeName);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error('Invalid upload path');
  }
  fs.writeFileSync(resolved, buffer);
  return resolved;
}

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(150),
  password: z.string().min(8).max(128),
  role: z.enum(['CANDIDATE', 'HR', 'COMPANY_ADMIN']),
  companyId: z.number().int().positive().optional(),
  designation: z.string().trim().max(120).optional(),
  employeeId: z.string().trim().max(60).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

const companyCreateSchema = z.object({
  name: z.string().trim().min(2).max(160),
  website: z.string().trim().url().max(255),
  emailDomain: z
    .string()
    .trim()
    .min(3)
    .max(120)
    .regex(/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/),
  cinNumber: z.string().trim().min(4).max(60),
  registeredAddress: z.string().trim().min(5).max(300),
  authorizedHrContact: z.string().trim().email().max(150),
  industry: z.string().trim().max(80).optional(),
});

const salaryCreateSchema = z.object({
  offerLetterId: z.number().int().positive().optional().nullable(),
  companyId: z.number().int().positive().optional().nullable(),
  companyName: z.string().trim().min(2).max(160),
  jobDesignation: z.string().trim().min(2).max(120),
  annualCtc: z.number().int().min(100000).max(100000000),
  fixedSalary: z.number().int().min(50000).max(100000000),
  variableSalary: z.number().int().min(0).max(50000000),
  experienceLevel: z.enum(['Entry', 'Mid', 'Senior', 'Lead']),
  location: z.string().trim().min(2).max(100),
  consentGiven: z.literal(true),
});

const fraudCreateSchema = z.object({
  category: z.enum([
    'FAKE_OFFER_LETTER',
    'FAKE_HR',
    'FRAUDULENT_AGENCY',
    'PAYMENT_SCAM',
    'COMPANY_IMPERSONATION',
    'MANIPULATED_DOCUMENT',
  ]),
  entityName: z.string().trim().min(2).max(160),
  entityEmailOrDomain: z.string().trim().min(3).max(160),
  companyId: z.number().int().positive().optional().nullable(),
  description: z.string().trim().min(15).max(3000),
});

export function createApiRouter(): Router {
  const router = Router();

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please try again later.' },
  });

  const verifyLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Upload rate limit reached. Please wait a few minutes.' },
  });

  // Ensure demo seed runs lazily on API activity
  router.use(async (_req, _res, next) => {
    try {
      await ensureDemoDataSeeded();
    } catch (err) {
      console.error('Lazy seed error:', err);
    }
    next();
  });

  // Health
  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'OfferTrust API' });
  });

  // Overview stats from database
  router.get('/stats/overview', async (_req, res) => {
    try {
      const [
        totalCandidates,
        totalCompanies,
        verifiedCompanies,
        totalOffers,
        verifiedOffers,
        suspiciousOffers,
        duplicateOffers,
        pendingOffers,
        activeFraudInvestigations,
        publicSalaries,
      ] = await Promise.all([
        db
          .select({ count: count() })
          .from(users)
          .where(eq(users.role, 'CANDIDATE')),
        db.select({ count: count() }).from(companies),
        db
          .select({ count: count() })
          .from(companies)
          .where(eq(companies.verificationStatus, 'VERIFIED')),
        db.select({ count: count() }).from(offerLetters),
        db
          .select({ count: count() })
          .from(offerLetters)
          .where(eq(offerLetters.verificationStatus, 'VERIFIED')),
        db
          .select({ count: count() })
          .from(offerLetters)
          .where(eq(offerLetters.verificationStatus, 'SUSPICIOUS')),
        db
          .select({ count: count() })
          .from(offerLetters)
          .where(eq(offerLetters.verificationStatus, 'DUPLICATE')),
        db
          .select({ count: count() })
          .from(offerLetters)
          .where(eq(offerLetters.verificationStatus, 'PENDING_REVIEW')),
        db
          .select({ count: count() })
          .from(fraudReports)
          .where(
            or(
              eq(fraudReports.investigationStatus, 'SUBMITTED'),
              eq(fraudReports.investigationStatus, 'UNDER_INVESTIGATION'),
              eq(fraudReports.investigationStatus, 'NEEDS_EVIDENCE')
            )
          ),
        db
          .select({ count: count() })
          .from(salaryRecords)
          .where(and(eq(salaryRecords.consentGiven, true), eq(salaryRecords.isPublic, true))),
      ]);

      res.json({
        totalCandidates: Number(totalCandidates[0]?.count ?? 0),
        totalCompanies: Number(totalCompanies[0]?.count ?? 0),
        verifiedCompanies: Number(verifiedCompanies[0]?.count ?? 0),
        uploadedOffers: Number(totalOffers[0]?.count ?? 0),
        verifiedOffers: Number(verifiedOffers[0]?.count ?? 0),
        suspiciousOffers: Number(suspiciousOffers[0]?.count ?? 0),
        duplicateOffers: Number(duplicateOffers[0]?.count ?? 0),
        pendingRequests: Number(pendingOffers[0]?.count ?? 0),
        fraudReportsUnderInvestigation: Number(
          activeFraudInvestigations[0]?.count ?? 0
        ),
        publicSalaryRecords: Number(publicSalaries[0]?.count ?? 0),
      });
    } catch (err) {
      console.error('Stats overview error:', err);
      res.status(500).json({ error: 'Failed to load platform statistics' });
    }
  });

  // Auth: Register
  router.post('/auth/register', authLimiter, async (req, res) => {
    try {
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid registration data',
        });
      }

      const email = parsed.data.email.toLowerCase();
      const existing = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      if (existing[0]) {
        return res
          .status(409)
          .json({ error: 'An account with this email already exists.' });
      }

      const passwordHash = await hashPassword(parsed.data.password);
      const uid = `local_${crypto.randomUUID()}`;

      const [created] = await db
        .insert(users)
        .values({
          uid,
          email,
          passwordHash,
          name: parsed.data.name,
          role: parsed.data.role,
          isDemo: false,
          isActive: true,
        })
        .returning();

      if (parsed.data.role === 'CANDIDATE') {
        await db.insert(candidateProfiles).values({
          userId: created.id,
          experienceYears: 0,
        });
      } else if (parsed.data.role === 'HR') {
        await db.insert(hrProfiles).values({
          userId: created.id,
          companyId: parsed.data.companyId ?? null,
          corporateEmail: email,
          designation: parsed.data.designation || 'HR Representative',
          employeeId: parsed.data.employeeId || null,
          verificationStatus: 'PENDING',
        });
      }

      const authUser = {
        id: created.id,
        uid: created.uid,
        email: created.email,
        name: created.name,
        role: created.role as UserRole,
        isDemo: created.isDemo,
        isActive: created.isActive,
      };

      const token = signAuthToken(authUser);

      await recordAuditLog({
        userId: created.id,
        userEmail: created.email,
        userRole: created.role,
        action: 'USER_REGISTER',
        targetType: 'USER',
        targetId: created.id,
        reason: 'New account registration',
      });

      res.status(201).json({ token, user: authUser });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'Registration failed' });
    }
  });

  // Auth: Email + Password Login
  router.post('/auth/login', authLimiter, async (req, res) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Valid email and password required' });
      }

      const email = parsed.data.email.toLowerCase();
      const rows = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      const userRow = rows[0];
      if (!userRow || !userRow.passwordHash) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      if (!userRow.isActive) {
        return res.status(403).json({ error: 'Account has been deactivated' });
      }

      const valid = await verifyPassword(parsed.data.password, userRow.passwordHash);
      if (!valid) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      const authUser = {
        id: userRow.id,
        uid: userRow.uid,
        email: userRow.email,
        name: userRow.name,
        role: userRow.role as UserRole,
        isDemo: userRow.isDemo,
        isActive: userRow.isActive,
      };

      const token = signAuthToken(authUser);
      res.json({ token, user: authUser });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Authentication failed' });
    }
  });

  // Auth: Simulated Demo Account Quick Login
  router.get('/auth/demo-accounts', (_req, res) => {
    res.json({
      accounts: DEMO_ACCOUNTS,
      demoPassword: DEMO_PASSWORD,
      disclaimer:
        'Simulated demo accounts for evaluation only. Simulated records are clearly labeled and never presented as genuine company-verified records.',
    });
  });

  router.post('/auth/demo-login', authLimiter, async (req, res) => {
    try {
      const email = String(req.body?.email || '').toLowerCase();
      const allowed = DEMO_ACCOUNTS.find((a) => a.email === email);
      if (!allowed) {
        return res.status(400).json({ error: 'Unknown demo account' });
      }

      const rows = await db
        .select()
        .from(users)
        .where(and(eq(users.email, email), eq(users.isDemo, true)))
        .limit(1);

      const userRow = rows[0];
      if (!userRow) {
        return res.status(404).json({ error: 'Demo user not initialized' });
      }

      const authUser = {
        id: userRow.id,
        uid: userRow.uid,
        email: userRow.email,
        name: userRow.name,
        role: userRow.role as UserRole,
        isDemo: userRow.isDemo,
        isActive: userRow.isActive,
      };

      const token = signAuthToken(authUser);
      res.json({ token, user: authUser });
    } catch (err) {
      console.error('Demo login error:', err);
      res.status(500).json({ error: 'Demo sign-in failed' });
    }
  });

  // Auth: Me + Profile
  router.get('/auth/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      const [candProfile, hrProfile, companyOwned] = await Promise.all([
        db
          .select()
          .from(candidateProfiles)
          .where(eq(candidateProfiles.userId, user.id))
          .limit(1),
        db
          .select()
          .from(hrProfiles)
          .where(eq(hrProfiles.userId, user.id))
          .limit(1),
        db
          .select()
          .from(companies)
          .where(eq(companies.adminUserId, user.id)),
      ]);

      let hrCompany = null;
      if (hrProfile[0]?.companyId) {
        const compRows = await db
          .select()
          .from(companies)
          .where(eq(companies.id, hrProfile[0].companyId))
          .limit(1);
        hrCompany = compRows[0] ?? null;
      }

      res.json({
        user,
        candidateProfile: candProfile[0] ?? null,
        hrProfile: hrProfile[0] ?? null,
        hrCompany,
        managedCompanies: companyOwned,
      });
    } catch (err) {
      console.error('Get me error:', err);
      res.status(500).json({ error: 'Failed to load profile' });
    }
  });

  router.put('/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      const {
        name,
        phone,
        location,
        currentTitle,
        experienceYears,
        skills,
        linkedinUrl,
        bio,
        designation,
        companyId,
        employeeId,
      } = req.body ?? {};

      if (typeof name === 'string' && name.trim().length >= 2) {
        await db
          .update(users)
          .set({ name: name.trim(), updatedAt: new Date() })
          .where(eq(users.id, user.id));
      }

      if (user.role === 'CANDIDATE') {
        await db
          .insert(candidateProfiles)
          .values({
            userId: user.id,
            phone: phone ? String(phone).trim() : null,
            location: location ? String(location).trim() : null,
            currentTitle: currentTitle ? String(currentTitle).trim() : null,
            experienceYears: Number(experienceYears) || 0,
            skills: skills ? String(skills).trim() : null,
            linkedinUrl: linkedinUrl ? String(linkedinUrl).trim() : null,
            bio: bio ? String(bio).trim() : null,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: candidateProfiles.userId,
            set: {
              phone: phone ? String(phone).trim() : null,
              location: location ? String(location).trim() : null,
              currentTitle: currentTitle ? String(currentTitle).trim() : null,
              experienceYears: Number(experienceYears) || 0,
              skills: skills ? String(skills).trim() : null,
              linkedinUrl: linkedinUrl ? String(linkedinUrl).trim() : null,
              bio: bio ? String(bio).trim() : null,
              updatedAt: new Date(),
            },
          });
      } else if (user.role === 'HR') {
        await db
          .insert(hrProfiles)
          .values({
            userId: user.id,
            companyId: companyId ? Number(companyId) : null,
            corporateEmail: user.email,
            designation: designation ? String(designation).trim() : 'HR Partner',
            employeeId: employeeId ? String(employeeId).trim() : null,
            verificationStatus: 'PENDING',
          })
          .onConflictDoUpdate({
            target: hrProfiles.userId,
            set: {
              companyId: companyId ? Number(companyId) : undefined,
              designation: designation
                ? String(designation).trim()
                : undefined,
              employeeId: employeeId ? String(employeeId).trim() : undefined,
            },
          });
      }

      res.json({ success: true });
    } catch (err) {
      console.error('Update profile error:', err);
      res.status(500).json({ error: 'Failed to update profile' });
    }
  });

  // Downloadable sample PDFs for live demo verification
  router.get('/demo/sample-pdf/:kind', (req, res) => {
    const kind = req.params.kind;
    if (kind !== 'verified' && kind !== 'suspicious' && kind !== 'duplicate') {
      return res.status(400).json({ error: 'Invalid sample type' });
    }
    const { fileName, buffer } = generateDemoSampleOfferPdf(kind);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(buffer);
  });

  // Offer Verification: Upload & Analyze PDF
  router.post(
    '/offers/verify',
    requireAuth,
    verifyLimiter,
    upload.single('file'),
    async (req: AuthRequest, res) => {
      try {
        const user = req.user!;
        const file = req.file;
        if (!file) {
          return res.status(400).json({ error: 'Please attach a PDF offer letter.' });
        }

        if (
          file.mimetype !== 'application/pdf' &&
          !file.originalname.toLowerCase().endsWith('.pdf')
        ) {
          return res
            .status(400)
            .json({ error: 'Only PDF files are accepted for offer verification.' });
        }

        if (!isValidPdfBuffer(file.buffer)) {
          return res.status(400).json({
            error: 'Invalid PDF file signature. Please upload an authentic PDF document.',
          });
        }

        const clientExtractedText = String(req.body?.extractedText || '').slice(
          0,
          30000
        );
        const rawMethod = String(req.body?.extractionMethod || 'PDF_JS');
        const extractionMethod =
          rawMethod === 'OCR_TESSERACT' || rawMethod === 'HYBRID'
            ? rawMethod
            : 'PDF_JS';

        const isOfficialRecordRequested =
          req.body?.isOfficialRecord === 'true' ||
          req.body?.isOfficialRecord === true;

        const companyIdOverride = req.body?.companyId
          ? Number(req.body.companyId)
          : null;

        const output = await processAndVerifyOffer({
          user,
          pdfBuffer: file.buffer,
          fileName: file.originalname,
          clientExtractedText,
          extractionMethod,
          isOfficialRecordRequested,
          companyIdOverride,
        });

        res.status(201).json(output);
      } catch (err: unknown) {
        console.error('Offer verification error:', err);
        const msg =
          err instanceof Error ? err.message : 'Offer verification failed';
        res.status(400).json({ error: msg });
      }
    }
  );

  // List Offers (RBAC-enforced)
  router.get('/offers', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      const statusFilter = req.query.status ? String(req.query.status) : null;
      const search = req.query.q ? String(req.query.q).trim() : null;

      let rows: Array<typeof offerLetters.$inferSelect> = [];

      if (user.role === 'PLATFORM_ADMIN') {
        rows = await db
          .select()
          .from(offerLetters)
          .orderBy(desc(offerLetters.createdAt));
      } else if (user.role === 'HR') {
        const hrRows = await db
          .select()
          .from(hrProfiles)
          .where(eq(hrProfiles.userId, user.id))
          .limit(1);
        const hrCompId = hrRows[0]?.companyId;
        if (hrCompId && hrRows[0]?.verificationStatus === 'VERIFIED') {
          rows = await db
            .select()
            .from(offerLetters)
            .where(
              or(
                eq(offerLetters.uploaderUserId, user.id),
                eq(offerLetters.companyId, hrCompId)
              )
            )
            .orderBy(desc(offerLetters.createdAt));
        } else {
          rows = await db
            .select()
            .from(offerLetters)
            .where(eq(offerLetters.uploaderUserId, user.id))
            .orderBy(desc(offerLetters.createdAt));
        }
      } else if (user.role === 'COMPANY_ADMIN') {
        const owned = await db
          .select()
          .from(companies)
          .where(eq(companies.adminUserId, user.id));
        const companyIds = owned.map((c) => c.id);
        rows = await db
          .select()
          .from(offerLetters)
          .orderBy(desc(offerLetters.createdAt));
        rows = rows.filter(
          (r) =>
            r.uploaderUserId === user.id ||
            (r.companyId && companyIds.includes(r.companyId))
        );
      } else {
        // CANDIDATE: strict ownership — never expose other candidates' private PDFs
        rows = await db
          .select()
          .from(offerLetters)
          .where(eq(offerLetters.uploaderUserId, user.id))
          .orderBy(desc(offerLetters.createdAt));
      }

      if (statusFilter && statusFilter !== 'ALL') {
        rows = rows.filter((r) => r.verificationStatus === statusFilter);
      }
      if (search) {
        const q = search.toLowerCase();
        rows = rows.filter(
          (r) =>
            r.fileName.toLowerCase().includes(q) ||
            (r.companyName || '').toLowerCase().includes(q) ||
            (r.candidateName || '').toLowerCase().includes(q) ||
            (r.jobDesignation || '').toLowerCase().includes(q)
        );
      }

      // Attach verification results
      const results = await db.select().from(verificationResults);
      const resultMap = new Map(results.map((r) => [r.offerLetterId, r]));

      res.json({
        offers: rows.map((o) => ({
          ...o,
          verificationResult: resultMap.get(o.id) ?? null,
        })),
      });
    } catch (err) {
      console.error('List offers error:', err);
      res.status(500).json({ error: 'Failed to load offer letters' });
    }
  });

  // Get Offer Detail (RBAC ownership check)
  router.get('/offers/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid offer ID' });
      }

      const offerRows = await db
        .select()
        .from(offerLetters)
        .where(eq(offerLetters.id, id))
        .limit(1);
      const offer = offerRows[0];
      if (!offer) {
        return res.status(404).json({ error: 'Offer letter not found' });
      }

      const user = req.user!;
      let authorized =
        user.role === 'PLATFORM_ADMIN' || offer.uploaderUserId === user.id;

      if (!authorized && user.role === 'HR' && offer.companyId) {
        const hr = await db
          .select()
          .from(hrProfiles)
          .where(
            and(
              eq(hrProfiles.userId, user.id),
              eq(hrProfiles.companyId, offer.companyId),
              eq(hrProfiles.verificationStatus, 'VERIFIED')
            )
          )
          .limit(1);
        authorized = Boolean(hr[0]);
      }

      if (!authorized && user.role === 'COMPANY_ADMIN' && offer.companyId) {
        const comp = await db
          .select()
          .from(companies)
          .where(
            and(
              eq(companies.id, offer.companyId),
              eq(companies.adminUserId, user.id)
            )
          )
          .limit(1);
        authorized = Boolean(comp[0]);
      }

      if (!authorized) {
        return res.status(403).json({
          error: 'Unauthorized to view this private offer verification record.',
        });
      }

      const [vrRows, dupMatches] = await Promise.all([
        db
          .select()
          .from(verificationResults)
          .where(eq(verificationResults.offerLetterId, id))
          .limit(1),
        db
          .select({
            id: offerLetters.id,
            fileName: offerLetters.fileName,
            verificationStatus: offerLetters.verificationStatus,
            createdAt: offerLetters.createdAt,
            isOfficialRecord: offerLetters.isOfficialRecord,
          })
          .from(offerLetters)
          .where(
            and(
              eq(offerLetters.sha256Hash, offer.sha256Hash),
              ne(offerLetters.id, offer.id)
            )
          ),
      ]);

      res.json({
        offer,
        verificationResult: vrRows[0] ?? null,
        duplicateHistory: dupMatches,
      });
    } catch (err) {
      console.error('Get offer detail error:', err);
      res.status(500).json({ error: 'Failed to load offer verification report' });
    }
  });

  // Update Offer Verification Status (HR / Company Admin / Platform Admin)
  router.patch(
    '/offers/:id/status',
    requireAuth,
    requireRole('HR', 'COMPANY_ADMIN', 'PLATFORM_ADMIN'),
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        const status = String(req.body?.status || '');
        const notes = String(req.body?.notes || '').trim();

        if (
          ![
            'VERIFIED',
            'SUSPICIOUS',
            'DUPLICATE',
            'PENDING_REVIEW',
            'UNVERIFIED',
          ].includes(status)
        ) {
          return res.status(400).json({ error: 'Invalid verification status' });
        }
        if (!notes) {
          return res
            .status(400)
            .json({ error: 'Review reason / notes are required for audit trail' });
        }

        const existing = await db
          .select()
          .from(offerLetters)
          .where(eq(offerLetters.id, id))
          .limit(1);
        const offer = existing[0];
        if (!offer) {
          return res.status(404).json({ error: 'Offer letter not found' });
        }

        const user = req.user!;
        if (user.role === 'HR') {
          const hr = await db
            .select()
            .from(hrProfiles)
            .where(
              and(
                eq(hrProfiles.userId, user.id),
                eq(hrProfiles.verificationStatus, 'VERIFIED')
              )
            )
            .limit(1);
          if (!hr[0] || hr[0].companyId !== offer.companyId) {
            return res.status(403).json({
              error: 'Verified HR identity for this company is required.',
            });
          }
        } else if (user.role === 'COMPANY_ADMIN') {
          const comp = offer.companyId
            ? await db
                .select()
                .from(companies)
                .where(
                  and(
                    eq(companies.id, offer.companyId),
                    eq(companies.adminUserId, user.id)
                  )
                )
                .limit(1)
            : [];
          if (!comp[0]) {
            return res
              .status(403)
              .json({ error: 'You do not administer this company.' });
          }
        }

        await db
          .update(offerLetters)
          .set({ verificationStatus: status })
          .where(eq(offerLetters.id, id));

        await db
          .update(verificationResults)
          .set({
            finalStatus: status,
            officialOfferMatched: status === 'VERIFIED',
            reviewedByUserId: user.id,
            reviewerNotes: notes,
          })
          .where(eq(verificationResults.offerLetterId, id));

        await createNotification({
          userId: offer.uploaderUserId,
          title: `Offer Verification Updated: ${status}`,
          message: `${offer.fileName} reviewed by ${user.name}: ${notes}`,
          type: 'VERIFICATION',
          linkPath: `/offers/${offer.id}`,
        });

        await recordAuditLog({
          userId: user.id,
          userEmail: user.email,
          userRole: user.role,
          action: 'MANUAL_OFFER_VERIFICATION',
          targetType: 'OFFER_LETTER',
          targetId: id,
          reason: notes,
          metadata: { newStatus: status, previousStatus: offer.verificationStatus },
        });

        res.json({ success: true, status });
      } catch (err) {
        console.error('Update offer status error:', err);
        res.status(500).json({ error: 'Failed to update offer verification' });
      }
    }
  );

  // Companies: Public list with search & filter
  router.get('/companies', async (req, res) => {
    try {
      const status = req.query.status ? String(req.query.status) : null;
      const q = req.query.q ? String(req.query.q).trim().toLowerCase() : null;

      let rows = await db
        .select()
        .from(companies)
        .orderBy(desc(companies.createdAt));

      if (status && status !== 'ALL') {
        rows = rows.filter((c) => c.verificationStatus === status);
      }
      if (q) {
        rows = rows.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.emailDomain.toLowerCase().includes(q) ||
            c.cinNumber.toLowerCase().includes(q) ||
            (c.industry || '').toLowerCase().includes(q)
        );
      }

      const docs = await db.select().from(companyVerificationDocuments);
      const docMap = new Map<number, Array<typeof companyVerificationDocuments.$inferSelect>>();
      for (const d of docs) {
        const list = docMap.get(d.companyId) ?? [];
        list.push(d);
        docMap.set(d.companyId, list);
      }

      res.json({
        companies: rows.map((c) => ({
          ...c,
          documents: docMap.get(c.id) ?? [],
        })),
      });
    } catch (err) {
      console.error('List companies error:', err);
      res.status(500).json({ error: 'Failed to load companies' });
    }
  });

  // Register a company for verification
  router.post(
    '/companies',
    requireAuth,
    requireRole('COMPANY_ADMIN', 'PLATFORM_ADMIN'),
    upload.single('document'),
    async (req: AuthRequest, res) => {
      try {
        const parsed = companyCreateSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: parsed.error.issues[0]?.message || 'Invalid company details',
          });
        }

        const domain = parsed.data.emailDomain.toLowerCase();
        const existingDomain = await db
          .select()
          .from(companies)
          .where(eq(companies.emailDomain, domain))
          .limit(1);
        if (existingDomain[0]) {
          return res.status(409).json({
            error: `Corporate domain ${domain} is already registered.`,
          });
        }

        const user = req.user!;
        const [created] = await db
          .insert(companies)
          .values({
            adminUserId: user.id,
            name: parsed.data.name,
            website: parsed.data.website,
            emailDomain: domain,
            cinNumber: parsed.data.cinNumber,
            registeredAddress: parsed.data.registeredAddress,
            authorizedHrContact: parsed.data.authorizedHrContact.toLowerCase(),
            industry: parsed.data.industry || 'Technology',
            verificationStatus: 'PENDING',
            isSimulated: false,
          })
          .returning();

        if (req.file) {
          const storagePath = saveSafeBuffer(
            COMPANY_DOCS_DIR,
            req.file.originalname,
            req.file.buffer
          );
          const hash = crypto
            .createHash('sha256')
            .update(req.file.buffer)
            .digest('hex');

          await db.insert(companyVerificationDocuments).values({
            companyId: created.id,
            documentType: String(
              req.body?.documentType || 'Corporate Registration Document'
            ),
            fileName: req.file.originalname,
            fileSize: req.file.size,
            sha256Hash: hash,
            storagePath,
            status: 'PENDING',
            uploadedByUserId: user.id,
          });
        }

        await recordAuditLog({
          userId: user.id,
          userEmail: user.email,
          userRole: user.role,
          action: 'SUBMIT_COMPANY_VERIFICATION',
          targetType: 'COMPANY',
          targetId: created.id,
          reason: 'New company submitted for verification',
          metadata: { emailDomain: domain },
        });

        res.status(201).json({ company: created });
      } catch (err) {
        console.error('Create company error:', err);
        res.status(500).json({ error: 'Failed to submit company verification' });
      }
    }
  );

  // Admin: Approve / Reject / Suspend company
  router.patch(
    '/companies/:id/status',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        const status = String(req.body?.status || '');
        const notes = String(req.body?.notes || '').trim();
        if (!['VERIFIED', 'PENDING', 'REJECTED', 'SUSPENDED'].includes(status)) {
          return res.status(400).json({ error: 'Invalid company status' });
        }
        if (!notes) {
          return res.status(400).json({ error: 'Decision reason is required' });
        }

        const rows = await db
          .select()
          .from(companies)
          .where(eq(companies.id, id))
          .limit(1);
        const company = rows[0];
        if (!company) {
          return res.status(404).json({ error: 'Company not found' });
        }

        await db
          .update(companies)
          .set({
            verificationStatus: status,
            reviewNotes: notes,
            verifiedAt: status === 'VERIFIED' ? new Date() : company.verifiedAt,
          })
          .where(eq(companies.id, id));

        if (company.adminUserId) {
          await createNotification({
            userId: company.adminUserId,
            title: `Company Status Updated: ${status}`,
            message: `${company.name} verification status changed to ${status}. Reason: ${notes}`,
            type: 'COMPANY',
            linkPath: '/companies',
          });
        }

        await recordAuditLog({
          userId: req.user!.id,
          userEmail: req.user!.email,
          userRole: req.user!.role,
          action: 'UPDATE_COMPANY_STATUS',
          targetType: 'COMPANY',
          targetId: id,
          reason: notes,
          metadata: { newStatus: status, companyName: company.name },
        });

        res.json({ success: true, status });
      } catch (err) {
        console.error('Update company status error:', err);
        res.status(500).json({ error: 'Failed to update company status' });
      }
    }
  );

  // HR Profiles management (Company Admin & Platform Admin)
  router.get(
    '/hr-profiles',
    requireAuth,
    requireRole('COMPANY_ADMIN', 'PLATFORM_ADMIN'),
    async (req: AuthRequest, res) => {
      try {
        const user = req.user!;
        const allHrs = await db.select().from(hrProfiles);
        const allUsers = await db.select().from(users);
        const allCompanies = await db.select().from(companies);

        const userMap = new Map(allUsers.map((u) => [u.id, u]));
        const compMap = new Map(allCompanies.map((c) => [c.id, c]));

        let filtered = allHrs;
        if (user.role === 'COMPANY_ADMIN') {
          const ownedIds = new Set(
            allCompanies
              .filter((c) => c.adminUserId === user.id)
              .map((c) => c.id)
          );
          filtered = allHrs.filter(
            (h) => h.companyId && ownedIds.has(h.companyId)
          );
        }

        res.json({
          hrProfiles: filtered.map((h) => ({
            ...h,
            userName: userMap.get(h.userId)?.name ?? 'HR User',
            userEmail: userMap.get(h.userId)?.email ?? h.corporateEmail,
            isDemo: userMap.get(h.userId)?.isDemo ?? false,
            companyName: h.companyId
              ? compMap.get(h.companyId)?.name ?? 'Unassigned'
              : 'Unassigned',
          })),
        });
      } catch (err) {
        console.error('List HR profiles error:', err);
        res.status(500).json({ error: 'Failed to load HR profiles' });
      }
    }
  );

  router.patch(
    '/hr-profiles/:id/status',
    requireAuth,
    requireRole('COMPANY_ADMIN', 'PLATFORM_ADMIN'),
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        const status = String(req.body?.status || '');
        const reason = String(req.body?.reason || 'HR identity review').trim();
        if (!['VERIFIED', 'PENDING', 'REJECTED'].includes(status)) {
          return res.status(400).json({ error: 'Invalid HR verification status' });
        }

        const hrRows = await db
          .select()
          .from(hrProfiles)
          .where(eq(hrProfiles.id, id))
          .limit(1);
        const hr = hrRows[0];
        if (!hr) {
          return res.status(404).json({ error: 'HR profile not found' });
        }

        const user = req.user!;
        if (user.role === 'COMPANY_ADMIN') {
          if (!hr.companyId) {
            return res.status(403).json({ error: 'HR has no assigned company' });
          }
          const comp = await db
            .select()
            .from(companies)
            .where(
              and(
                eq(companies.id, hr.companyId),
                eq(companies.adminUserId, user.id)
              )
            )
            .limit(1);
          if (!comp[0]) {
            return res
              .status(403)
              .json({ error: 'You cannot verify HR outside your company.' });
          }
        }

        await db
          .update(hrProfiles)
          .set({ verificationStatus: status, verifiedByUserId: user.id })
          .where(eq(hrProfiles.id, id));

        await createNotification({
          userId: hr.userId,
          title: `HR Verification Status: ${status}`,
          message: `Your HR representative identity has been marked ${status}.`,
          type: 'COMPANY',
          linkPath: '/dashboard/hr',
        });

        await recordAuditLog({
          userId: user.id,
          userEmail: user.email,
          userRole: user.role,
          action: 'UPDATE_HR_VERIFICATION',
          targetType: 'HR_PROFILE',
          targetId: id,
          reason,
          metadata: { status },
        });

        res.json({ success: true, status });
      } catch (err) {
        console.error('Update HR status error:', err);
        res.status(500).json({ error: 'Failed to update HR status' });
      }
    }
  );

  // Salary Transparency (Anonymous public view + consent management)
  router.get('/salaries', async (req, res) => {
    try {
      const companyFilter = req.query.company
        ? String(req.query.company).trim().toLowerCase()
        : null;
      const roleFilter = req.query.role
        ? String(req.query.role).trim().toLowerCase()
        : null;
      const levelFilter = req.query.level ? String(req.query.level) : null;

      // Never return userId or identifiable candidate info
      let rows = await db
        .select({
          id: salaryRecords.id,
          companyName: salaryRecords.companyName,
          jobDesignation: salaryRecords.jobDesignation,
          annualCtc: salaryRecords.annualCtc,
          fixedSalary: salaryRecords.fixedSalary,
          variableSalary: salaryRecords.variableSalary,
          experienceLevel: salaryRecords.experienceLevel,
          location: salaryRecords.location,
          verificationStatus: salaryRecords.verificationStatus,
          isSimulated: salaryRecords.isSimulated,
          createdAt: salaryRecords.createdAt,
        })
        .from(salaryRecords)
        .where(
          and(
            eq(salaryRecords.consentGiven, true),
            eq(salaryRecords.isPublic, true)
          )
        )
        .orderBy(desc(salaryRecords.createdAt));

      if (companyFilter) {
        rows = rows.filter((r) =>
          r.companyName.toLowerCase().includes(companyFilter)
        );
      }
      if (roleFilter) {
        rows = rows.filter((r) =>
          r.jobDesignation.toLowerCase().includes(roleFilter)
        );
      }
      if (levelFilter && levelFilter !== 'ALL') {
        rows = rows.filter((r) => r.experienceLevel === levelFilter);
      }

      // Compute aggregates for charts
      const byCompanyMap = new Map<string, number[]>();
      const byRoleMap = new Map<string, number[]>();
      for (const r of rows) {
        const compArr = byCompanyMap.get(r.companyName) ?? [];
        compArr.push(r.annualCtc);
        byCompanyMap.set(r.companyName, compArr);

        const roleArr = byRoleMap.get(r.jobDesignation) ?? [];
        roleArr.push(r.annualCtc);
        byRoleMap.set(r.jobDesignation, roleArr);
      }

      const calcStats = (vals: number[]) => {
        const sorted = [...vals].sort((a, b) => a - b);
        const avg = Math.round(
          vals.reduce((acc, v) => acc + v, 0) / Math.max(vals.length, 1)
        );
        const mid = Math.floor(sorted.length / 2);
        const median =
          sorted.length % 2 === 0
            ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
            : sorted[mid] ?? 0;
        return { averageCtc: avg, medianCtc: median, count: vals.length };
      };

      const companyBenchmarks = Array.from(byCompanyMap.entries()).map(
        ([companyName, vals]) => ({
          name: companyName.replace(/\s+(Pvt Ltd|Ltd|India|LLP)$/i, ''),
          fullName: companyName,
          ...calcStats(vals),
        })
      );

      const roleBenchmarks = Array.from(byRoleMap.entries()).map(
        ([roleName, vals]) => ({
          name: roleName,
          ...calcStats(vals),
        })
      );

      res.json({
        salaries: rows,
        companyBenchmarks,
        roleBenchmarks,
      });
    } catch (err) {
      console.error('List salaries error:', err);
      res.status(500).json({ error: 'Failed to load salary benchmarks' });
    }
  });

  router.get('/salaries/mine', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await db
        .select()
        .from(salaryRecords)
        .where(eq(salaryRecords.userId, req.user!.id))
        .orderBy(desc(salaryRecords.createdAt));

      const consents = await db
        .select()
        .from(consentRecords)
        .where(eq(consentRecords.userId, req.user!.id))
        .orderBy(desc(consentRecords.actionTimestamp));

      res.json({ salaries: rows, consents });
    } catch (err) {
      console.error('List my salaries error:', err);
      res.status(500).json({ error: 'Failed to load your salary disclosures' });
    }
  });

  router.post(
    '/salaries',
    requireAuth,
    requireRole('CANDIDATE', 'PLATFORM_ADMIN'),
    async (req: AuthRequest, res) => {
      try {
        const parsed = salaryCreateSchema.safeParse({
          ...req.body,
          annualCtc: Number(req.body?.annualCtc),
          fixedSalary: Number(req.body?.fixedSalary),
          variableSalary: Number(req.body?.variableSalary || 0),
          offerLetterId: req.body?.offerLetterId
            ? Number(req.body.offerLetterId)
            : null,
          companyId: req.body?.companyId ? Number(req.body.companyId) : null,
        });

        if (!parsed.success) {
          return res.status(400).json({
            error:
              parsed.error.issues[0]?.message ||
              'Explicit consent and valid salary figures are required.',
          });
        }

        const user = req.user!;
        let verificationStatus = 'UNVERIFIED';

        if (parsed.data.offerLetterId) {
          const offerRows = await db
            .select()
            .from(offerLetters)
            .where(
              and(
                eq(offerLetters.id, parsed.data.offerLetterId),
                eq(offerLetters.uploaderUserId, user.id)
              )
            )
            .limit(1);
          if (offerRows[0]) {
            verificationStatus = offerRows[0].verificationStatus;
          }
        }

        const [record] = await db
          .insert(salaryRecords)
          .values({
            userId: user.id,
            offerLetterId: parsed.data.offerLetterId ?? null,
            companyId: parsed.data.companyId ?? null,
            companyName: parsed.data.companyName,
            jobDesignation: parsed.data.jobDesignation,
            annualCtc: parsed.data.annualCtc,
            fixedSalary: parsed.data.fixedSalary,
            variableSalary: parsed.data.variableSalary,
            experienceLevel: parsed.data.experienceLevel,
            location: parsed.data.location,
            verificationStatus,
            consentGiven: true,
            isPublic: true,
            isSimulated: false,
          })
          .returning();

        await db.insert(consentRecords).values({
          userId: user.id,
          salaryRecordId: record.id,
          consentType: 'SALARY_TRANSPARENCY',
          granted: true,
          ipOrContext: 'explicit_candidate_consent_form',
        });

        await recordAuditLog({
          userId: user.id,
          userEmail: user.email,
          userRole: user.role,
          action: 'SHARE_SALARY_WITH_CONSENT',
          targetType: 'SALARY_RECORD',
          targetId: record.id,
          reason: 'Candidate granted explicit consent for anonymized salary disclosure',
        });

        res.status(201).json({ salary: record });
      } catch (err) {
        console.error('Create salary error:', err);
        res.status(500).json({ error: 'Failed to submit salary disclosure' });
      }
    }
  );

  router.patch(
    '/salaries/:id/consent',
    requireAuth,
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        const granted = Boolean(req.body?.granted);

        const rows = await db
          .select()
          .from(salaryRecords)
          .where(eq(salaryRecords.id, id))
          .limit(1);
        const record = rows[0];
        if (!record) {
          return res.status(404).json({ error: 'Salary record not found' });
        }
        if (
          record.userId !== req.user!.id &&
          req.user!.role !== 'PLATFORM_ADMIN'
        ) {
          return res.status(403).json({ error: 'Unauthorized' });
        }

        await db
          .update(salaryRecords)
          .set({
            consentGiven: granted,
            isPublic: granted,
          })
          .where(eq(salaryRecords.id, id));

        await db.insert(consentRecords).values({
          userId: record.userId,
          salaryRecordId: record.id,
          consentType: 'SALARY_TRANSPARENCY',
          granted,
          withdrawnAt: granted ? null : new Date(),
          ipOrContext: granted
            ? 'consent_reauthorized'
            : 'candidate_withdrew_consent',
        });

        await recordAuditLog({
          userId: req.user!.id,
          userEmail: req.user!.email,
          userRole: req.user!.role,
          action: granted ? 'GRANT_SALARY_CONSENT' : 'WITHDRAW_SALARY_CONSENT',
          targetType: 'SALARY_RECORD',
          targetId: id,
          reason: granted
            ? 'Candidate re-enabled public anonymous salary visibility'
            : 'Candidate withdrew consent; record removed from public benchmarks',
        });

        res.json({ success: true, granted });
      } catch (err) {
        console.error('Consent toggle error:', err);
        res.status(500).json({ error: 'Failed to update consent preference' });
      }
    }
  );

  // Fraud Reporting & Evidence-Backed Suspicious Entity Registry
  router.get('/suspicious-entities', async (req, res) => {
    try {
      const q = req.query.q ? String(req.query.q).trim().toLowerCase() : null;
      let rows = await db
        .select()
        .from(suspiciousEntityRecords)
        .where(ne(suspiciousEntityRecords.status, 'REMOVED'))
        .orderBy(desc(suspiciousEntityRecords.createdAt));

      if (q) {
        rows = rows.filter(
          (r) =>
            r.entityName.toLowerCase().includes(q) ||
            r.identifier.toLowerCase().includes(q) ||
            r.publicSummary.toLowerCase().includes(q)
        );
      }
      res.json({ entities: rows });
    } catch (err) {
      console.error('List suspicious entities error:', err);
      res.status(500).json({ error: 'Failed to load suspicious entity registry' });
    }
  });

  router.get('/fraud-reports', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      let rows = await db
        .select()
        .from(fraudReports)
        .orderBy(desc(fraudReports.createdAt));

      if (user.role !== 'PLATFORM_ADMIN' && user.role !== 'COMPANY_ADMIN') {
        rows = rows.filter((r) => r.reporterUserId === user.id);
      } else if (user.role === 'COMPANY_ADMIN') {
        const owned = await db
          .select()
          .from(companies)
          .where(eq(companies.adminUserId, user.id));
        const ownedIds = new Set(owned.map((c) => c.id));
        rows = rows.filter(
          (r) =>
            r.reporterUserId === user.id ||
            (r.companyId && ownedIds.has(r.companyId))
        );
      }

      res.json({ reports: rows });
    } catch (err) {
      console.error('List fraud reports error:', err);
      res.status(500).json({ error: 'Failed to load fraud reports' });
    }
  });

  router.post(
    '/fraud-reports',
    requireAuth,
    upload.single('evidence'),
    async (req: AuthRequest, res) => {
      try {
        const parsed = fraudCreateSchema.safeParse({
          ...req.body,
          companyId: req.body?.companyId ? Number(req.body.companyId) : null,
        });
        if (!parsed.success) {
          return res.status(400).json({
            error:
              parsed.error.issues[0]?.message || 'Invalid fraud report fields',
          });
        }

        let evidenceFileName: string | null = null;
        let evidenceHash: string | null = null;
        let evidenceStoragePath: string | null = null;

        if (req.file) {
          evidenceFileName = req.file.originalname;
          evidenceHash = crypto
            .createHash('sha256')
            .update(req.file.buffer)
            .digest('hex');
          evidenceStoragePath = saveSafeBuffer(
            FRAUD_EVIDENCE_DIR,
            req.file.originalname,
            req.file.buffer
          );
        }

        const user = req.user!;
        const [report] = await db
          .insert(fraudReports)
          .values({
            reporterUserId: user.id,
            category: parsed.data.category,
            entityName: parsed.data.entityName,
            entityEmailOrDomain: parsed.data.entityEmailOrDomain.toLowerCase(),
            companyId: parsed.data.companyId ?? null,
            description: parsed.data.description,
            evidenceFileName,
            evidenceHash,
            evidenceStoragePath,
            investigationStatus: 'SUBMITTED',
            isSimulated: false,
          })
          .returning();

        await createNotification({
          userId: user.id,
          title: 'Fraud Report Submitted',
          message: `Report #${report.id} against ${report.entityName} is queued for compliance investigation. Entities are never blacklisted without verified evidence.`,
          type: 'FRAUD',
          linkPath: '/fraud-reporting',
        });

        await recordAuditLog({
          userId: user.id,
          userEmail: user.email,
          userRole: user.role,
          action: 'SUBMIT_FRAUD_REPORT',
          targetType: 'FRAUD_REPORT',
          targetId: report.id,
          reason: `Category: ${report.category}`,
          metadata: { entityName: report.entityName },
        });

        res.status(201).json({ report });
      } catch (err) {
        console.error('Create fraud report error:', err);
        res.status(500).json({ error: 'Failed to submit fraud report' });
      }
    }
  );

  router.patch(
    '/fraud-reports/:id/status',
    requireAuth,
    requireRole('PLATFORM_ADMIN', 'COMPANY_ADMIN'),
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        const status = String(req.body?.status || '');
        const notes = String(req.body?.notes || '').trim();
        const publishToRegistry = Boolean(req.body?.publishToRegistry);

        if (
          ![
            'SUBMITTED',
            'UNDER_INVESTIGATION',
            'NEEDS_EVIDENCE',
            'APPROVED_VERIFIED',
            'REJECTED',
          ].includes(status)
        ) {
          return res.status(400).json({ error: 'Invalid investigation status' });
        }
        if (!notes) {
          return res
            .status(400)
            .json({ error: 'Investigation decision notes are required' });
        }

        const rows = await db
          .select()
          .from(fraudReports)
          .where(eq(fraudReports.id, id))
          .limit(1);
        const report = rows[0];
        if (!report) {
          return res.status(404).json({ error: 'Fraud report not found' });
        }

        // Never publicly blacklist based on unverified allegation!
        if (publishToRegistry && status !== 'APPROVED_VERIFIED') {
          return res.status(400).json({
            error:
              'Entities can only be added to the Suspicious Entity Registry after investigation is APPROVED_VERIFIED with evidence.',
          });
        }

        await db
          .update(fraudReports)
          .set({
            investigationStatus: status,
            investigatorNotes: notes,
            assignedAdminId: req.user!.id,
            updatedAt: new Date(),
          })
          .where(eq(fraudReports.id, id));

        if (
          publishToRegistry &&
          status === 'APPROVED_VERIFIED' &&
          req.user!.role === 'PLATFORM_ADMIN'
        ) {
          const entityType =
            report.category === 'COMPANY_IMPERSONATION'
              ? 'COMPANY_IMPERSONATOR'
              : report.category === 'FAKE_HR'
              ? 'FAKE_HR'
              : report.category === 'FRAUDULENT_AGENCY'
              ? 'FRAUDULENT_AGENCY'
              : 'SCAM_DOMAIN';

          await db.insert(suspiciousEntityRecords).values({
            entityName: report.entityName,
            entityType,
            identifier: report.entityEmailOrDomain,
            severity: 'HIGH',
            evidenceCount: report.evidenceHash ? 2 : 1,
            linkedFraudReportId: report.id,
            status: 'ACTIVE_WARNING',
            publicSummary: notes,
            isSimulated: false,
          });
        }

        await createNotification({
          userId: report.reporterUserId,
          title: `Fraud Report #${report.id} Updated`,
          message: `Status changed to ${status.replace('_', ' ')}: ${notes}`,
          type: 'FRAUD',
          linkPath: '/fraud-reporting',
        });

        await recordAuditLog({
          userId: req.user!.id,
          userEmail: req.user!.email,
          userRole: req.user!.role,
          action: 'UPDATE_FRAUD_INVESTIGATION',
          targetType: 'FRAUD_REPORT',
          targetId: id,
          reason: notes,
          metadata: { status, publishToRegistry },
        });

        res.json({ success: true, status });
      } catch (err) {
        console.error('Update fraud report error:', err);
        res.status(500).json({ error: 'Failed to update fraud report' });
      }
    }
  );

  // Appeals Management
  router.get('/appeals', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      let rows = await db
        .select()
        .from(appeals)
        .orderBy(desc(appeals.createdAt));

      if (user.role !== 'PLATFORM_ADMIN') {
        rows = rows.filter((a) => a.appellantUserId === user.id);
      }
      res.json({ appeals: rows });
    } catch (err) {
      console.error('List appeals error:', err);
      res.status(500).json({ error: 'Failed to load appeals' });
    }
  });

  router.post('/appeals', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { suspiciousEntityId, fraudReportId, reason, supportingStatement } =
        req.body ?? {};
      if (
        !reason ||
        String(reason).trim().length < 5 ||
        !supportingStatement ||
        String(supportingStatement).trim().length < 10
      ) {
        return res
          .status(400)
          .json({ error: 'Please provide a clear appeal reason and statement.' });
      }

      const [created] = await db
        .insert(appeals)
        .values({
          suspiciousEntityId: suspiciousEntityId
            ? Number(suspiciousEntityId)
            : null,
          fraudReportId: fraudReportId ? Number(fraudReportId) : null,
          appellantUserId: req.user!.id,
          appellantEmail: req.user!.email,
          reason: String(reason).trim(),
          supportingStatement: String(supportingStatement).trim(),
          status: 'PENDING',
        })
        .returning();

      if (suspiciousEntityId) {
        await db
          .update(suspiciousEntityRecords)
          .set({ status: 'UNDER_APPEAL' })
          .where(eq(suspiciousEntityRecords.id, Number(suspiciousEntityId)));
      }

      await recordAuditLog({
        userId: req.user!.id,
        userEmail: req.user!.email,
        userRole: req.user!.role,
        action: 'SUBMIT_APPEAL',
        targetType: 'APPEAL',
        targetId: created.id,
        reason: created.reason,
      });

      res.status(201).json({ appeal: created });
    } catch (err) {
      console.error('Create appeal error:', err);
      res.status(500).json({ error: 'Failed to submit appeal' });
    }
  });

  router.patch(
    '/appeals/:id/status',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        const status = String(req.body?.status || '');
        const notes = String(req.body?.notes || '').trim();
        if (!['PENDING', 'APPROVED_REMOVED', 'REJECTED'].includes(status)) {
          return res.status(400).json({ error: 'Invalid appeal status' });
        }
        if (!notes) {
          return res.status(400).json({ error: 'Decision notes are required' });
        }

        const rows = await db
          .select()
          .from(appeals)
          .where(eq(appeals.id, id))
          .limit(1);
        const appeal = rows[0];
        if (!appeal) {
          return res.status(404).json({ error: 'Appeal not found' });
        }

        await db
          .update(appeals)
          .set({
            status,
            adminDecisionNotes: notes,
            reviewedByUserId: req.user!.id,
            updatedAt: new Date(),
          })
          .where(eq(appeals.id, id));

        if (appeal.suspiciousEntityId) {
          await db
            .update(suspiciousEntityRecords)
            .set({
              status:
                status === 'APPROVED_REMOVED' ? 'REMOVED' : 'ACTIVE_WARNING',
            })
            .where(eq(suspiciousEntityRecords.id, appeal.suspiciousEntityId));
        }

        await createNotification({
          userId: appeal.appellantUserId,
          title: `Appeal #${appeal.id} Resolved`,
          message: `Appeal status: ${status}. Notes: ${notes}`,
          type: 'SYSTEM',
          linkPath: '/fraud-reporting',
        });

        await recordAuditLog({
          userId: req.user!.id,
          userEmail: req.user!.email,
          userRole: req.user!.role,
          action: 'RESOLVE_APPEAL',
          targetType: 'APPEAL',
          targetId: id,
          reason: notes,
          metadata: { status },
        });

        res.json({ success: true, status });
      } catch (err) {
        console.error('Resolve appeal error:', err);
        res.status(500).json({ error: 'Failed to resolve appeal' });
      }
    }
  );

  // Notifications
  router.get('/notifications', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await db
        .select()
        .from(notifications)
        .where(eq(notifications.userId, req.user!.id))
        .orderBy(desc(notifications.createdAt));

      res.json({ notifications: rows });
    } catch (err) {
      console.error('List notifications error:', err);
      res.status(500).json({ error: 'Failed to load notifications' });
    }
  });

  router.patch(
    '/notifications/:id/read',
    requireAuth,
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        await db
          .update(notifications)
          .set({ isRead: true })
          .where(
            and(
              eq(notifications.id, id),
              eq(notifications.userId, req.user!.id)
            )
          );
        res.json({ success: true });
      } catch (err) {
        console.error('Mark notification read error:', err);
        res.status(500).json({ error: 'Failed to mark notification as read' });
      }
    }
  );

  router.post(
    '/notifications/read-all',
    requireAuth,
    async (req: AuthRequest, res) => {
      try {
        await db
          .update(notifications)
          .set({ isRead: true })
          .where(eq(notifications.userId, req.user!.id));
        res.json({ success: true });
      } catch (err) {
        console.error('Mark all notifications read error:', err);
        res.status(500).json({ error: 'Failed to update notifications' });
      }
    }
  );

  // Admin Console Endpoints (Strictly PLATFORM_ADMIN)
  router.get(
    '/admin/users',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (_req, res) => {
      try {
        const rows = await db
          .select({
            id: users.id,
            uid: users.uid,
            email: users.email,
            name: users.name,
            role: users.role,
            isDemo: users.isDemo,
            isActive: users.isActive,
            createdAt: users.createdAt,
          })
          .from(users)
          .orderBy(desc(users.createdAt));
        res.json({ users: rows });
      } catch (err) {
        console.error('Admin list users error:', err);
        res.status(500).json({ error: 'Failed to load users' });
      }
    }
  );

  router.patch(
    '/admin/users/:id/status',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        const isActive = Boolean(req.body?.isActive);
        const reason = String(req.body?.reason || 'Admin user status change').trim();
        if (id === req.user!.id && !isActive) {
          return res
            .status(400)
            .json({ error: 'Cannot deactivate your own active admin account.' });
        }

        await db
          .update(users)
          .set({ isActive, updatedAt: new Date() })
          .where(eq(users.id, id));

        await recordAuditLog({
          userId: req.user!.id,
          userEmail: req.user!.email,
          userRole: req.user!.role,
          action: isActive ? 'ACTIVATE_USER' : 'SUSPEND_USER',
          targetType: 'USER',
          targetId: id,
          reason,
        });

        res.json({ success: true, isActive });
      } catch (err) {
        console.error('Admin user status error:', err);
        res.status(500).json({ error: 'Failed to update user status' });
      }
    }
  );

  router.get(
    '/admin/audit-logs',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (_req, res) => {
      try {
        const rows = await db
          .select()
          .from(auditLogs)
          .orderBy(desc(auditLogs.createdAt))
          .limit(200);
        res.json({ logs: rows });
      } catch (err) {
        console.error('Admin audit logs error:', err);
        res.status(500).json({ error: 'Failed to load audit logs' });
      }
    }
  );

  router.get(
    '/admin/duplicates',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (_req, res) => {
      try {
        const rows = await db
          .select()
          .from(offerLetters)
          .orderBy(desc(offerLetters.createdAt));

        const byHash = new Map<string, Array<typeof offerLetters.$inferSelect>>();
        for (const row of rows) {
          const group = byHash.get(row.sha256Hash) ?? [];
          group.push(row);
          byHash.set(row.sha256Hash, group);
        }

        const duplicateClusters = Array.from(byHash.entries())
          .filter(
            ([, group]) =>
              group.length > 1 ||
              group.some((g) => g.verificationStatus === 'DUPLICATE')
          )
          .map(([sha256Hash, group]) => ({
            sha256Hash,
            count: group.length,
            offers: group,
          }));

        res.json({ clusters: duplicateClusters });
      } catch (err) {
        console.error('Admin duplicates error:', err);
        res.status(500).json({ error: 'Failed to load duplicate clusters' });
      }
    }
  );

  // Blacklist / Suspicious Entity status management by Platform Admin
  router.patch(
    '/admin/suspicious-entities/:id/status',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        const status = String(req.body?.status || '');
        const reason = String(req.body?.reason || '').trim();
        if (!['ACTIVE_WARNING', 'UNDER_APPEAL', 'REMOVED'].includes(status)) {
          return res.status(400).json({ error: 'Invalid status' });
        }
        if (!reason) {
          return res.status(400).json({ error: 'Reason is required' });
        }

        await db
          .update(suspiciousEntityRecords)
          .set({ status })
          .where(eq(suspiciousEntityRecords.id, id));

        await recordAuditLog({
          userId: req.user!.id,
          userEmail: req.user!.email,
          userRole: req.user!.role,
          action: 'UPDATE_SUSPICIOUS_ENTITY_STATUS',
          targetType: 'SUSPICIOUS_ENTITY',
          targetId: id,
          reason,
          metadata: { status },
        });

        res.json({ success: true, status });
      } catch (err) {
        console.error('Update suspicious entity error:', err);
        res.status(500).json({ error: 'Failed to update entity status' });
      }
    }
  );

  // Contact Us endpoint
  router.post('/contact', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const name = String(req.body?.name || '').trim();
      const email = String(req.body?.email || '').trim();
      const subject = String(req.body?.subject || '').trim();
      const message = String(req.body?.message || '').trim();

      if (!name || !email.includes('@') || !subject || message.length < 10) {
        return res
          .status(400)
          .json({ error: 'Please complete all fields with a valid email and message.' });
      }

      await recordAuditLog({
        userId: req.user?.id ?? null,
        userEmail: email,
        userRole: req.user?.role ?? 'GUEST',
        action: 'CONTACT_INQUIRY',
        targetType: 'SUPPORT',
        reason: subject,
        metadata: { name, messagePreview: message.slice(0, 200) },
      });

      res.status(201).json({
        success: true,
        message: 'Thank you. Your inquiry has been logged for our trust & compliance team.',
      });
    } catch (err) {
      console.error('Contact inquiry error:', err);
      res.status(500).json({ error: 'Failed to submit contact inquiry' });
    }
  });

  // Delete candidate's own offer / withdraw account data (Retention & Deletion policy)
  router.delete('/offers/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const rows = await db
        .select()
        .from(offerLetters)
        .where(eq(offerLetters.id, id))
        .limit(1);
      const offer = rows[0];
      if (!offer) {
        return res.status(404).json({ error: 'Offer letter not found' });
      }
      if (
        offer.uploaderUserId !== req.user!.id &&
        req.user!.role !== 'PLATFORM_ADMIN'
      ) {
        return res.status(403).json({ error: 'Unauthorized' });
      }

      await db.delete(offerLetters).where(eq(offerLetters.id, id));

      await recordAuditLog({
        userId: req.user!.id,
        userEmail: req.user!.email,
        userRole: req.user!.role,
        action: 'DELETE_OFFER_RECORD',
        targetType: 'OFFER_LETTER',
        targetId: id,
        reason: 'User-initiated data deletion request',
      });

      res.json({ success: true });
    } catch (err) {
      console.error('Delete offer error:', err);
      res.status(500).json({ error: 'Failed to delete offer record' });
    }
  });

  // Multi-turn Gemini Recruitment Safety & Verification Assistant
  const chatSchema = z.object({
    message: z.string().trim().min(1).max(2000),
    mode: z.enum(['advisor', 'fast']).default('advisor'),
    currentPath: z.string().max(120).optional(),
    history: z
      .array(
        z.object({
          role: z.enum(['user', 'model']),
          text: z.string().max(4000),
        })
      )
      .max(24)
      .default([]),
  });

  router.post(
    '/chat',
    verifyLimiter,
    optionalAuth,
    async (req: AuthRequest, res) => {
      try {
        const parsed = chatSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error:
              parsed.error.issues[0]?.message || 'Invalid chat message payload',
          });
        }

        const result = await runOfferTrustChat({
          message: parsed.data.message,
          history: parsed.data.history,
          mode: parsed.data.mode,
          userRole: req.user?.role,
          currentPath: parsed.data.currentPath,
        });

        res.json(result);
      } catch (err: unknown) {
        console.error('Gemini chat error:', err);
        const msg =
          err instanceof Error
            ? err.message
            : 'Assistant temporarily unavailable';
        res.status(502).json({ error: msg });
      }
    }
  );

  // Fallback JSON 404 for unknown API routes
  router.use((_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  // Suppress unused import warning on express
  void express;

  return router;
}
