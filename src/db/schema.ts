import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

// 1. Users
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  name: text('name').notNull(),
  role: text('role').notNull().default('CANDIDATE'), // CANDIDATE | HR | COMPANY_ADMIN | PLATFORM_ADMIN
  isDemo: boolean('is_demo').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 2. Candidate Profiles
export const candidateProfiles = pgTable('candidate_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  phone: text('phone'),
  location: text('location'),
  currentTitle: text('current_title'),
  experienceYears: integer('experience_years').default(0),
  skills: text('skills'),
  linkedinUrl: text('linkedin_url'),
  bio: text('bio'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 3. Companies
export const companies = pgTable('companies', {
  id: serial('id').primaryKey(),
  adminUserId: integer('admin_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  name: text('name').notNull(),
  website: text('website').notNull(),
  emailDomain: text('email_domain').notNull().unique(),
  cinNumber: text('cin_number').notNull(),
  registeredAddress: text('registered_address').notNull(),
  authorizedHrContact: text('authorized_hr_contact').notNull(),
  industry: text('industry').default('Technology'),
  verificationStatus: text('verification_status').notNull().default('PENDING'), // VERIFIED | PENDING | REJECTED | SUSPENDED
  reviewNotes: text('review_notes'),
  isSimulated: boolean('is_simulated').notNull().default(false),
  verifiedAt: timestamp('verified_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 4. Company Verification Documents
export const companyVerificationDocuments = pgTable(
  'company_verification_documents',
  {
    id: serial('id').primaryKey(),
    companyId: integer('company_id')
      .references(() => companies.id, { onDelete: 'cascade' })
      .notNull(),
    documentType: text('document_type').notNull(),
    fileName: text('file_name').notNull(),
    fileSize: integer('file_size').notNull(),
    sha256Hash: text('sha256_hash').notNull(),
    storagePath: text('storage_path').notNull(),
    status: text('status').notNull().default('PENDING'), // PENDING | APPROVED | REJECTED
    reviewNotes: text('review_notes'),
    uploadedByUserId: integer('uploaded_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  }
);

// 5. HR Profiles
export const hrProfiles = pgTable('hr_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  companyId: integer('company_id').references(() => companies.id, {
    onDelete: 'set null',
  }),
  corporateEmail: text('corporate_email').notNull(),
  designation: text('designation').notNull(),
  employeeId: text('employee_id'),
  verificationStatus: text('verification_status').notNull().default('PENDING'), // VERIFIED | PENDING | REJECTED
  verifiedByUserId: integer('verified_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 6. Offer Letters
export const offerLetters = pgTable('offer_letters', {
  id: serial('id').primaryKey(),
  uploaderUserId: integer('uploader_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  uploaderRole: text('uploader_role').notNull(),
  companyId: integer('company_id').references(() => companies.id, {
    onDelete: 'set null',
  }),
  isOfficialRecord: boolean('is_official_record').notNull().default(false),
  fileName: text('file_name').notNull(),
  fileSize: integer('file_size').notNull(),
  mimeType: text('mime_type').notNull().default('application/pdf'),
  storagePath: text('storage_path').notNull(),
  sha256Hash: text('sha256_hash').notNull(),
  extractedText: text('extracted_text').notNull().default(''),
  extractionMethod: text('extraction_method').notNull().default('PDF_JS'), // PDF_JS | OCR_TESSERACT | HYBRID
  candidateName: text('candidate_name'),
  companyName: text('company_name'),
  emailDomainFound: text('email_domain_found'),
  hrEmailFound: text('hr_email_found'),
  hrNameFound: text('hr_name_found'),
  contactPhoneFound: text('contact_phone_found'),
  jobDesignation: text('job_designation'),
  annualCtc: numeric('annual_ctc', { precision: 12, scale: 2 }),
  fixedSalary: numeric('fixed_salary', { precision: 12, scale: 2 }),
  variableSalary: numeric('variable_salary', { precision: 12, scale: 2 }),
  joiningDate: text('joining_date'),
  location: text('location'),
  verificationStatus: text('verification_status')
    .notNull()
    .default('PENDING_REVIEW'), // VERIFIED | SUSPICIOUS | DUPLICATE | PENDING_REVIEW | UNVERIFIED
  isSimulated: boolean('is_simulated').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 7. Verification Results
export interface AnomalyIndicator {
  code: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  title: string;
  detail: string;
}

export const verificationResults = pgTable('verification_results', {
  id: serial('id').primaryKey(),
  offerLetterId: integer('offer_letter_id')
    .references(() => offerLetters.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  finalStatus: text('final_status').notNull(), // VERIFIED | SUSPICIOUS | DUPLICATE | PENDING_REVIEW | UNVERIFIED
  domainVerified: boolean('domain_verified').notNull().default(false),
  companyRecordMatched: boolean('company_record_matched')
    .notNull()
    .default(false),
  officialOfferMatched: boolean('official_offer_matched')
    .notNull()
    .default(false),
  duplicateDetected: boolean('duplicate_detected').notNull().default(false),
  duplicateOfOfferId: integer('duplicate_of_offer_id'),
  signaturePresent: boolean('signature_present').notNull().default(false),
  anomalyIndicators: jsonb('anomaly_indicators')
    .$type<AnomalyIndicator[]>()
    .notNull()
    .default([]),
  aiSummary: text('ai_summary').notNull().default(''),
  matchedCompanyData: jsonb('matched_company_data').$type<Record<
    string,
    unknown
  > | null>(),
  reviewedByUserId: integer('reviewed_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  reviewerNotes: text('reviewer_notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 8. Document Hashes
export const documentHashes = pgTable('document_hashes', {
  id: serial('id').primaryKey(),
  sha256Hash: text('sha256_hash').notNull(),
  offerLetterId: integer('offer_letter_id')
    .references(() => offerLetters.id, { onDelete: 'cascade' })
    .notNull(),
  uploaderUserId: integer('uploader_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  companyName: text('company_name'),
  candidateName: text('candidate_name'),
  annualCtc: text('annual_ctc'),
  joiningDate: text('joining_date'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 9. Salary Records
export const salaryRecords = pgTable('salary_records', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  offerLetterId: integer('offer_letter_id').references(() => offerLetters.id, {
    onDelete: 'set null',
  }),
  companyId: integer('company_id').references(() => companies.id, {
    onDelete: 'set null',
  }),
  companyName: text('company_name').notNull(),
  jobDesignation: text('job_designation').notNull(),
  annualCtc: integer('annual_ctc').notNull(),
  fixedSalary: integer('fixed_salary').notNull(),
  variableSalary: integer('variable_salary').notNull().default(0),
  experienceLevel: text('experience_level').notNull(), // Entry | Mid | Senior | Lead
  location: text('location').notNull(),
  verificationStatus: text('verification_status').notNull().default('UNVERIFIED'),
  consentGiven: boolean('consent_given').notNull().default(true),
  isPublic: boolean('is_public').notNull().default(true),
  isSimulated: boolean('is_simulated').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 10. Consent Records
export const consentRecords = pgTable('consent_records', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  salaryRecordId: integer('salary_record_id')
    .references(() => salaryRecords.id, { onDelete: 'cascade' })
    .notNull(),
  consentType: text('consent_type').notNull().default('SALARY_TRANSPARENCY'),
  granted: boolean('granted').notNull().default(true),
  actionTimestamp: timestamp('action_timestamp').defaultNow().notNull(),
  ipOrContext: text('ip_or_context').default('web_portal'),
  withdrawnAt: timestamp('withdrawn_at'),
});

// 11. Fraud Reports
export const fraudReports = pgTable('fraud_reports', {
  id: serial('id').primaryKey(),
  reporterUserId: integer('reporter_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  category: text('category').notNull(), // FAKE_OFFER_LETTER | FAKE_HR | FRAUDULENT_AGENCY | PAYMENT_SCAM | COMPANY_IMPERSONATION | MANIPULATED_DOCUMENT
  entityName: text('entity_name').notNull(),
  entityEmailOrDomain: text('entity_email_or_domain').notNull(),
  companyId: integer('company_id').references(() => companies.id, {
    onDelete: 'set null',
  }),
  description: text('description').notNull(),
  evidenceFileName: text('evidence_file_name'),
  evidenceHash: text('evidence_hash'),
  evidenceStoragePath: text('evidence_storage_path'),
  investigationStatus: text('investigation_status')
    .notNull()
    .default('SUBMITTED'), // SUBMITTED | UNDER_INVESTIGATION | NEEDS_EVIDENCE | APPROVED_VERIFIED | REJECTED
  investigatorNotes: text('investigator_notes'),
  assignedAdminId: integer('assigned_admin_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  isSimulated: boolean('is_simulated').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 12. Suspicious Entity Records (Evidence-backed Registry)
export const suspiciousEntityRecords = pgTable('suspicious_entity_records', {
  id: serial('id').primaryKey(),
  entityName: text('entity_name').notNull(),
  entityType: text('entity_type').notNull(), // COMPANY_IMPERSONATOR | FAKE_HR | FRAUDULENT_AGENCY | SCAM_DOMAIN
  identifier: text('identifier').notNull(),
  severity: text('severity').notNull().default('HIGH'), // MEDIUM | HIGH | CRITICAL
  evidenceCount: integer('evidence_count').notNull().default(1),
  linkedFraudReportId: integer('linked_fraud_report_id').references(
    () => fraudReports.id,
    { onDelete: 'set null' }
  ),
  status: text('status').notNull().default('ACTIVE_WARNING'), // ACTIVE_WARNING | UNDER_APPEAL | REMOVED
  publicSummary: text('public_summary').notNull(),
  isSimulated: boolean('is_simulated').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 13. Appeals
export const appeals = pgTable('appeals', {
  id: serial('id').primaryKey(),
  suspiciousEntityId: integer('suspicious_entity_id').references(
    () => suspiciousEntityRecords.id,
    { onDelete: 'set null' }
  ),
  fraudReportId: integer('fraud_report_id').references(() => fraudReports.id, {
    onDelete: 'set null',
  }),
  appellantUserId: integer('appellant_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  appellantEmail: text('appellant_email').notNull(),
  reason: text('reason').notNull(),
  supportingStatement: text('supporting_statement').notNull(),
  status: text('status').notNull().default('PENDING'), // PENDING | APPROVED_REMOVED | REJECTED
  adminDecisionNotes: text('admin_decision_notes'),
  reviewedByUserId: integer('reviewed_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 14. Notifications
export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  type: text('type').notNull().default('SYSTEM'), // VERIFICATION | DUPLICATE | FRAUD | COMPANY | SYSTEM
  isRead: boolean('is_read').notNull().default(false),
  linkPath: text('link_path'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 15. Audit Logs
export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  userEmail: text('user_email').notNull(),
  userRole: text('user_role').notNull(),
  action: text('action').notNull(),
  targetType: text('target_type').notNull(),
  targetId: text('target_id'),
  reason: text('reason').notNull(),
  metadata: jsonb('metadata').$type<Record<string, unknown>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  candidateProfile: one(candidateProfiles, {
    fields: [users.id],
    references: [candidateProfiles.userId],
  }),
  hrProfile: one(hrProfiles, {
    fields: [users.id],
    references: [hrProfiles.userId],
  }),
  offerLetters: many(offerLetters),
  notifications: many(notifications),
}));

export const companiesRelations = relations(companies, ({ many }) => ({
  verificationDocuments: many(companyVerificationDocuments),
  hrProfiles: many(hrProfiles),
  offerLetters: many(offerLetters),
}));

export const offerLettersRelations = relations(offerLetters, ({ one }) => ({
  uploader: one(users, {
    fields: [offerLetters.uploaderUserId],
    references: [users.id],
  }),
  company: one(companies, {
    fields: [offerLetters.companyId],
    references: [companies.id],
  }),
  verificationResult: one(verificationResults, {
    fields: [offerLetters.id],
    references: [verificationResults.offerLetterId],
  }),
}));
