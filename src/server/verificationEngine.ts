import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { and, desc, eq, ilike, ne, or } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  companies,
  documentHashes,
  hrProfiles,
  offerLetters,
  suspiciousEntityRecords,
  verificationResults,
  type AnomalyIndicator,
} from '../db/schema.ts';
import {
  createNotification,
  recordAuditLog,
  type AuthenticatedUser,
} from './auth.ts';
import { analyzeOfferLetterWithAI } from './geminiVerify.ts';

const UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads', 'offers');

export function ensureUploadDirectory(): string {
  fs.mkdirSync(UPLOAD_ROOT, { recursive: true });
  return UPLOAD_ROOT;
}

export function resolveSafeUploadPath(fileName: string): string {
  const root = ensureUploadDirectory();
  const safeName = `${crypto.randomUUID()}_${path
    .basename(fileName)
    .replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const resolved = path.resolve(root, safeName);
  if (!resolved.startsWith(root + path.sep)) {
    throw new Error('Invalid file storage path');
  }
  return resolved;
}

export function isValidPdfBuffer(buffer: Buffer): boolean {
  if (buffer.byteLength < 5) return false;
  return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

export async function processAndVerifyOffer(params: {
  user: AuthenticatedUser;
  pdfBuffer: Buffer;
  fileName: string;
  clientExtractedText: string;
  extractionMethod: 'PDF_JS' | 'OCR_TESSERACT' | 'HYBRID';
  isOfficialRecordRequested: boolean;
  companyIdOverride?: number | null;
}) {
  const { user, pdfBuffer, fileName, clientExtractedText, extractionMethod } =
    params;

  if (!isValidPdfBuffer(pdfBuffer)) {
    throw new Error('Uploaded file is not a valid PDF document (%PDF header missing).');
  }

  const sha256Hash = crypto.createHash('sha256').update(pdfBuffer).digest('hex');
  const storagePath = resolveSafeUploadPath(fileName);
  fs.writeFileSync(storagePath, pdfBuffer);

  // Run AI extraction & forensic anomaly checks
  const { analysis, aiUsed, aiError } = await analyzeOfferLetterWithAI({
    pdfBuffer,
    clientExtractedText,
    fileName,
  });

  const combinedText = (
    clientExtractedText ||
    analysis.extractedTextSummary ||
    ''
  ).trim();

  // Check for official HR status if HR/Company Admin is uploading an official issued offer
  let isOfficialRecord = false;
  let verifiedCompanyFromUploader: typeof companies.$inferSelect | null = null;

  if (
    params.isOfficialRecordRequested &&
    (user.role === 'HR' || user.role === 'COMPANY_ADMIN' || user.role === 'PLATFORM_ADMIN')
  ) {
    if (user.role === 'HR') {
      const hrRows = await db
        .select()
        .from(hrProfiles)
        .where(eq(hrProfiles.userId, user.id))
        .limit(1);
      if (hrRows[0]?.companyId && hrRows[0].verificationStatus === 'VERIFIED') {
        const compRows = await db
          .select()
          .from(companies)
          .where(eq(companies.id, hrRows[0].companyId))
          .limit(1);
        if (compRows[0]?.verificationStatus === 'VERIFIED') {
          verifiedCompanyFromUploader = compRows[0];
          isOfficialRecord = true;
        }
      }
    } else if (user.role === 'COMPANY_ADMIN') {
      const compRows = await db
        .select()
        .from(companies)
        .where(
          params.companyIdOverride
            ? eq(companies.id, params.companyIdOverride)
            : eq(companies.adminUserId, user.id)
        )
        .limit(1);
      if (compRows[0]?.verificationStatus === 'VERIFIED') {
        verifiedCompanyFromUploader = compRows[0];
        isOfficialRecord = true;
      }
    } else if (user.role === 'PLATFORM_ADMIN' && params.companyIdOverride) {
      const compRows = await db
        .select()
        .from(companies)
        .where(eq(companies.id, params.companyIdOverride))
        .limit(1);
      if (compRows[0]?.verificationStatus === 'VERIFIED') {
        verifiedCompanyFromUploader = compRows[0];
        isOfficialRecord = true;
      }
    }
  }

  // 1. Lookup company in trusted registry
  let matchedCompany: typeof companies.$inferSelect | null =
    verifiedCompanyFromUploader;

  if (!matchedCompany && (analysis.emailDomain || analysis.companyName)) {
    const conditions = [];
    if (analysis.emailDomain) {
      conditions.push(eq(companies.emailDomain, analysis.emailDomain.toLowerCase()));
    }
    if (analysis.companyName && analysis.companyName.trim().length >= 3) {
      conditions.push(ilike(companies.name, `%${analysis.companyName.trim().slice(0, 30)}%`));
    }
    if (conditions.length > 0) {
      const found = await db
        .select()
        .from(companies)
        .where(or(...conditions))
        .limit(1);
      matchedCompany = found[0] ?? null;
    }
  }

  // 2. Check SHA-256 exact duplicate
  const existingHashes = await db
    .select()
    .from(documentHashes)
    .where(eq(documentHashes.sha256Hash, sha256Hash))
    .orderBy(desc(documentHashes.createdAt))
    .limit(5);

  const exactDuplicate = existingHashes[0] ?? null;

  // Check near-duplicate offer (same company + candidate + joiningDate, different uploader)
  let nearDuplicateOfferId: number | null = null;
  if (!exactDuplicate && analysis.candidateName && analysis.companyName) {
    const similarRows = await db
      .select()
      .from(offerLetters)
      .where(
        and(
          ilike(offerLetters.candidateName, analysis.candidateName.trim()),
          ilike(offerLetters.companyName, `%${analysis.companyName.trim().slice(0, 24)}%`),
          ne(offerLetters.uploaderUserId, user.id)
        )
      )
      .limit(1);
    if (similarRows[0]) {
      nearDuplicateOfferId = similarRows[0].id;
    }
  }

  // 3. Check evidence-backed suspicious entity registry
  const suspiciousMatches =
    analysis.hrEmail || analysis.emailDomain
      ? await db
          .select()
          .from(suspiciousEntityRecords)
          .where(
            and(
              eq(suspiciousEntityRecords.status, 'ACTIVE_WARNING'),
              or(
                analysis.hrEmail
                  ? ilike(suspiciousEntityRecords.identifier, analysis.hrEmail)
                  : undefined,
                analysis.emailDomain
                  ? ilike(suspiciousEntityRecords.identifier, `%${analysis.emailDomain}%`)
                  : undefined
              )
            )
          )
          .limit(3)
      : [];

  // 4. Cross-check against official HR-issued offer records
  let officialOfferMatched = isOfficialRecord;
  if (!officialOfferMatched && matchedCompany && analysis.candidateName) {
    const officialMatch = await db
      .select()
      .from(offerLetters)
      .where(
        and(
          eq(offerLetters.companyId, matchedCompany.id),
          eq(offerLetters.isOfficialRecord, true),
          ilike(offerLetters.candidateName, analysis.candidateName.trim())
        )
      )
      .limit(1);
    if (officialMatch[0]) {
      officialOfferMatched = true;
      // Check for salary/designation tampering compared to official record
      const officialCtc = officialMatch[0].annualCtc
        ? Number(officialMatch[0].annualCtc)
        : null;
      if (
        officialCtc &&
        analysis.annualCtc &&
        Math.abs(officialCtc - analysis.annualCtc) > officialCtc * 0.05
      ) {
        officialOfferMatched = false;
        analysis.anomalies.push({
          code: 'SALARY_TAMPER_MISMATCH',
          severity: 'CRITICAL',
          title: 'Salary figure conflicts with official HR record',
          detail: `Submitted CTC (${analysis.annualCtc.toLocaleString()}) diverges from the official HR-issued record (${officialCtc.toLocaleString()}) for this candidate.`,
        });
      }
    }
  }

  // 5. Domain verification & Anomaly reconciliation
  const anomalies: AnomalyIndicator[] = [...analysis.anomalies];
  let domainVerified = false;

  if (matchedCompany) {
    const extractedDomain = analysis.emailDomain?.toLowerCase();
    if (extractedDomain && extractedDomain === matchedCompany.emailDomain.toLowerCase()) {
      domainVerified = matchedCompany.verificationStatus === 'VERIFIED';
    } else if (extractedDomain) {
      anomalies.push({
        code: 'DOMAIN_MISMATCH',
        severity: 'CRITICAL',
        title: 'Corporate email domain mismatch',
        detail: `Offer references "${extractedDomain}", while verified registry domain for ${matchedCompany.name} is "${matchedCompany.emailDomain}".`,
      });
    }

    if (matchedCompany.verificationStatus === 'SUSPENDED') {
      anomalies.push({
        code: 'COMPANY_SUSPENDED',
        severity: 'CRITICAL',
        title: 'Employer verification is currently suspended',
        detail: `${matchedCompany.name} is currently suspended pending compliance investigation.`,
      });
    } else if (matchedCompany.verificationStatus === 'PENDING') {
      anomalies.push({
        code: 'COMPANY_PENDING',
        severity: 'LOW',
        title: 'Company verification pending review',
        detail: `${matchedCompany.name} has not yet completed corporate verification.`,
      });
    }
  } else {
    anomalies.push({
      code: 'UNREGISTERED_COMPANY',
      severity: 'MEDIUM',
      title: 'Company not found in trusted registry',
      detail:
        'Could not locate a verified corporate record matching the company name or email domain in this offer.',
    });
  }

  if (suspiciousMatches.length > 0) {
    anomalies.push({
      code: 'KNOWN_SUSPICIOUS_ENTITY',
      severity: 'CRITICAL',
      title: 'Matched evidence-backed suspicious entity alert',
      detail: suspiciousMatches[0].publicSummary,
    });
  }

  const duplicateDetected = Boolean(exactDuplicate || nearDuplicateOfferId);
  const duplicateOfOfferId =
    exactDuplicate?.offerLetterId ?? nearDuplicateOfferId ?? null;

  if (exactDuplicate) {
    anomalies.push({
      code: 'SHA256_EXACT_DUPLICATE',
      severity: 'HIGH',
      title: 'Identical SHA-256 document fingerprint found',
      detail: `This exact PDF binary was previously submitted under offer record #${exactDuplicate.offerLetterId}.`,
    });
  } else if (nearDuplicateOfferId) {
    anomalies.push({
      code: 'METADATA_DUPLICATE',
      severity: 'HIGH',
      title: 'Matching candidate, company & offer metadata detected',
      detail: `A closely matching offer letter already exists under record #${nearDuplicateOfferId}.`,
    });
  }

  // 6. Never declare VERIFIED on AI output alone — require trusted records!
  const hasCriticalOrHighScam = anomalies.some(
    (a) =>
      a.severity === 'CRITICAL' ||
      a.code === 'DOMAIN_MISMATCH' ||
      a.code === 'SALARY_TAMPER_MISMATCH' ||
      a.code === 'PAYMENT_DEMAND' ||
      a.code === 'FREE_EMAIL_DOMAIN' ||
      a.code === 'KNOWN_SUSPICIOUS_ENTITY'
  );

  let finalStatus:
    | 'VERIFIED'
    | 'SUSPICIOUS'
    | 'DUPLICATE'
    | 'PENDING_REVIEW'
    | 'UNVERIFIED';

  if (hasCriticalOrHighScam) {
    finalStatus = 'SUSPICIOUS';
  } else if (duplicateDetected && !isOfficialRecord) {
    finalStatus = 'DUPLICATE';
  } else if (
    matchedCompany?.verificationStatus === 'VERIFIED' &&
    domainVerified &&
    officialOfferMatched
  ) {
    finalStatus = 'VERIFIED';
  } else if (matchedCompany) {
    finalStatus = 'PENDING_REVIEW';
  } else {
    finalStatus = 'UNVERIFIED';
  }

  // Insert Offer Letter record
  const [insertedOffer] = await db
    .insert(offerLetters)
    .values({
      uploaderUserId: user.id,
      uploaderRole: user.role,
      companyId: matchedCompany?.id ?? null,
      isOfficialRecord,
      fileName,
      fileSize: pdfBuffer.byteLength,
      mimeType: 'application/pdf',
      storagePath,
      sha256Hash,
      extractedText: combinedText.slice(0, 25000),
      extractionMethod,
      candidateName: analysis.candidateName,
      companyName: analysis.companyName || matchedCompany?.name || null,
      emailDomainFound: analysis.emailDomain,
      hrEmailFound: analysis.hrEmail,
      hrNameFound: analysis.hrName,
      contactPhoneFound: analysis.contactPhone,
      jobDesignation: analysis.jobDesignation,
      annualCtc:
        analysis.annualCtc !== null ? analysis.annualCtc.toFixed(2) : null,
      fixedSalary:
        analysis.fixedSalary !== null ? analysis.fixedSalary.toFixed(2) : null,
      variableSalary:
        analysis.variableSalary !== null
          ? analysis.variableSalary.toFixed(2)
          : null,
      joiningDate: analysis.joiningDate,
      location: analysis.location,
      verificationStatus: finalStatus,
      isSimulated: false,
    })
    .returning();

  // Record document hash
  await db.insert(documentHashes).values({
    sha256Hash,
    offerLetterId: insertedOffer.id,
    uploaderUserId: user.id,
    companyName: insertedOffer.companyName,
    candidateName: insertedOffer.candidateName,
    annualCtc: insertedOffer.annualCtc ? String(insertedOffer.annualCtc) : null,
    joiningDate: insertedOffer.joiningDate,
  });

  // Insert verification result
  const [insertedResult] = await db
    .insert(verificationResults)
    .values({
      offerLetterId: insertedOffer.id,
      finalStatus,
      domainVerified,
      companyRecordMatched: Boolean(matchedCompany),
      officialOfferMatched,
      duplicateDetected,
      duplicateOfOfferId,
      signaturePresent: analysis.hasSignatureIndicator,
      anomalyIndicators: anomalies,
      aiSummary: analysis.aiAssessmentNote,
      matchedCompanyData: matchedCompany
        ? {
            id: matchedCompany.id,
            name: matchedCompany.name,
            website: matchedCompany.website,
            emailDomain: matchedCompany.emailDomain,
            cinNumber: matchedCompany.cinNumber,
            registeredAddress: matchedCompany.registeredAddress,
            verificationStatus: matchedCompany.verificationStatus,
            isSimulated: matchedCompany.isSimulated,
          }
        : null,
      reviewedByUserId: isOfficialRecord ? user.id : null,
    })
    .returning();

  // Notification & Audit Log
  await createNotification({
    userId: user.id,
    title: `Offer Analysis: ${finalStatus.replace('_', ' ')}`,
    message: `${fileName} completed verification with status ${finalStatus}.`,
    type:
      finalStatus === 'DUPLICATE'
        ? 'DUPLICATE'
        : finalStatus === 'SUSPICIOUS'
        ? 'FRAUD'
        : 'VERIFICATION',
    linkPath: `/offers/${insertedOffer.id}`,
  });

  await recordAuditLog({
    userId: user.id,
    userEmail: user.email,
    userRole: user.role,
    action: isOfficialRecord ? 'UPLOAD_OFFICIAL_OFFER' : 'VERIFY_OFFER_LETTER',
    targetType: 'OFFER_LETTER',
    targetId: insertedOffer.id,
    reason: `Automated verification completed (${finalStatus}). AI used: ${aiUsed}`,
    metadata: {
      sha256Hash,
      finalStatus,
      duplicateDetected,
      aiUsed,
      aiError: aiError ?? null,
    },
  });

  return {
    offer: insertedOffer,
    result: insertedResult,
    aiUsed,
    aiError,
  };
}
