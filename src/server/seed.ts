import crypto from 'crypto';
import { count } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  appeals,
  auditLogs,
  candidateProfiles,
  companies,
  companyVerificationDocuments,
  consentRecords,
  documentHashes,
  fraudReports,
  hrProfiles,
  notifications,
  offerLetters,
  salaryRecords,
  suspiciousEntityRecords,
  users,
  verificationResults,
} from '../db/schema.ts';
import { hashPassword } from './auth.ts';

let seedPromise: Promise<void> | null = null;

export const DEMO_PASSWORD = 'OfferTrust@2026';

export const DEMO_ACCOUNTS = [
  {
    role: 'CANDIDATE',
    email: 'candidate@offertrust.demo',
    name: 'Aarav Sharma',
    label: 'Candidate (Simulated)',
  },
  {
    role: 'HR',
    email: 'hr@vanguardcloud.demo',
    name: 'Meera Nair',
    label: 'HR Professional (Simulated)',
  },
  {
    role: 'COMPANY_ADMIN',
    email: 'company@vanguardcloud.demo',
    name: 'Vikram Deshmukh',
    label: 'Company Admin (Simulated)',
  },
  {
    role: 'PLATFORM_ADMIN',
    email: 'admin@offertrust.demo',
    name: 'Rohan Kulkarni',
    label: 'Platform Admin (Simulated)',
  },
] as const;

export async function ensureDemoDataSeeded(): Promise<void> {
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = (async () => {
    try {
      const existing = await db.select({ total: count() }).from(users);
      if (Number(existing[0]?.total ?? 0) > 0) {
        return;
      }

      const demoHash = await hashPassword(DEMO_PASSWORD);

      // 1. Platform Admin
      const [platformAdmin] = await db
        .insert(users)
        .values({
          uid: 'demo-platform-admin-1',
          email: 'admin@offertrust.demo',
          passwordHash: demoHash,
          name: 'Rohan Kulkarni',
          role: 'PLATFORM_ADMIN',
          isDemo: true,
          isActive: true,
        })
        .returning();

      // 2. Company Admin accounts (primary + secondary)
      const [companyAdmin1] = await db
        .insert(users)
        .values({
          uid: 'demo-company-admin-1',
          email: 'company@vanguardcloud.demo',
          passwordHash: demoHash,
          name: 'Vikram Deshmukh',
          role: 'COMPANY_ADMIN',
          isDemo: true,
          isActive: true,
        })
        .returning();

      const [companyAdmin2] = await db
        .insert(users)
        .values({
          uid: 'demo-company-admin-2',
          email: 'compliance@meridianfintech.demo',
          passwordHash: demoHash,
          name: 'Ananya Iyer',
          role: 'COMPANY_ADMIN',
          isDemo: true,
          isActive: true,
        })
        .returning();

      // 3. 10 Simulated Companies (7 Verified, 2 Pending, 1 Suspended)
      const companySeed = [
        {
          adminUserId: companyAdmin1.id,
          name: 'Vanguard Cloud Systems Pvt Ltd',
          website: 'https://vanguardcloud.demo',
          emailDomain: 'vanguardcloud.demo',
          cinNumber: 'U72900KA2021PTC148201',
          registeredAddress: 'Outer Ring Road, Bellandur, Bengaluru 560103',
          authorizedHrContact: 'hr@vanguardcloud.demo',
          industry: 'Cloud Infrastructure',
          verificationStatus: 'VERIFIED',
          reviewNotes: 'CIN and corporate domain verified against simulated registry.',
          isSimulated: true,
          verifiedAt: new Date(),
        },
        {
          adminUserId: companyAdmin2.id,
          name: 'Meridian FinTech Labs Ltd',
          website: 'https://meridianfintech.demo',
          emailDomain: 'meridianfintech.demo',
          cinNumber: 'U65990MH2020PLC342190',
          registeredAddress: 'Bandra Kurla Complex, Mumbai 400051',
          authorizedHrContact: 'talent@meridianfintech.demo',
          industry: 'Financial Technology',
          verificationStatus: 'VERIFIED',
          reviewNotes: 'Corporate registration & signatory authority confirmed (Simulated).',
          isSimulated: true,
          verifiedAt: new Date(),
        },
        {
          adminUserId: companyAdmin1.id,
          name: 'Kestrel Semiconductor India',
          website: 'https://kestrelsemi.demo',
          emailDomain: 'kestrelsemi.demo',
          cinNumber: 'U31909TG2019PTC131044',
          registeredAddress: 'HITEC City Phase II, Hyderabad 500081',
          authorizedHrContact: 'careers@kestrelsemi.demo',
          industry: 'Semiconductors',
          verificationStatus: 'VERIFIED',
          reviewNotes: 'Verified corporate entity (Simulated).',
          isSimulated: true,
          verifiedAt: new Date(),
        },
        {
          adminUserId: companyAdmin2.id,
          name: 'Solstice BioAnalytics Pvt Ltd',
          website: 'https://solsticebio.demo',
          emailDomain: 'solsticebio.demo',
          cinNumber: 'U73100DL2022PTC394112',
          registeredAddress: 'Cyber Hub Tower B, Gurugram 122002',
          authorizedHrContact: 'hr@solsticebio.demo',
          industry: 'Biotech & Data',
          verificationStatus: 'VERIFIED',
          reviewNotes: 'Verified corporate entity (Simulated).',
          isSimulated: true,
          verifiedAt: new Date(),
        },
        {
          adminUserId: companyAdmin1.id,
          name: 'Northstar Logistics AI',
          website: 'https://northstarlogistics.demo',
          emailDomain: 'northstarlogistics.demo',
          cinNumber: 'U63030TN2021PTC140882',
          registeredAddress: 'Tidel Park, Taramani, Chennai 600113',
          authorizedHrContact: 'people@northstarlogistics.demo',
          industry: 'Supply Chain AI',
          verificationStatus: 'VERIFIED',
          reviewNotes: 'Verified corporate entity (Simulated).',
          isSimulated: true,
          verifiedAt: new Date(),
        },
        {
          adminUserId: companyAdmin2.id,
          name: 'BluePeak Enterprise Security',
          website: 'https://bluepeaksec.demo',
          emailDomain: 'bluepeaksec.demo',
          cinNumber: 'U72900PN2020PTC191220',
          registeredAddress: 'Hinjawadi Phase II, Pune 411057',
          authorizedHrContact: 'hr@bluepeaksec.demo',
          industry: 'Cybersecurity',
          verificationStatus: 'VERIFIED',
          reviewNotes: 'Verified corporate entity (Simulated).',
          isSimulated: true,
          verifiedAt: new Date(),
        },
        {
          adminUserId: companyAdmin1.id,
          name: 'Crestline Digital Commerce',
          website: 'https://crestlinecommerce.demo',
          emailDomain: 'crestlinecommerce.demo',
          cinNumber: 'U74999KA2023PTC170455',
          registeredAddress: 'Indiranagar 100 Feet Road, Bengaluru 560038',
          authorizedHrContact: 'talent@crestlinecommerce.demo',
          industry: 'E-Commerce',
          verificationStatus: 'VERIFIED',
          reviewNotes: 'Verified corporate entity (Simulated).',
          isSimulated: true,
          verifiedAt: new Date(),
        },
        {
          adminUserId: companyAdmin1.id,
          name: 'Apex Robotics Automation',
          website: 'https://apexrobotics.demo',
          emailDomain: 'apexrobotics.demo',
          cinNumber: 'U29299MH2024PTC419010',
          registeredAddress: 'MIDC Industrial Estate, Pune 411026',
          authorizedHrContact: 'hr@apexrobotics.demo',
          industry: 'Industrial Robotics',
          verificationStatus: 'PENDING',
          reviewNotes: 'Awaiting corporate bank letterhead confirmation (Simulated).',
          isSimulated: true,
          verifiedAt: null,
        },
        {
          adminUserId: companyAdmin2.id,
          name: 'Horizon CleanEnergy Grid',
          website: 'https://horizonclean.demo',
          emailDomain: 'horizonclean.demo',
          cinNumber: 'U40106GJ2024PTC149876',
          registeredAddress: 'GIFT City Tower 1, Gandhinagar 382355',
          authorizedHrContact: 'hiring@horizonclean.demo',
          industry: 'Clean Energy',
          verificationStatus: 'PENDING',
          reviewNotes: 'CIN validation queued for admin review (Simulated).',
          isSimulated: true,
          verifiedAt: null,
        },
        {
          adminUserId: companyAdmin2.id,
          name: 'Vertex Talent Staffing LLP',
          website: 'https://vertextalent-agency.demo',
          emailDomain: 'vertextalent-agency.demo',
          cinNumber: 'AAJ-9941-SIM',
          registeredAddress: 'Noida Sector 62, Uttar Pradesh 201309',
          authorizedHrContact: 'desk@vertextalent-agency.demo',
          industry: 'Staffing',
          verificationStatus: 'SUSPENDED',
          reviewNotes: 'Suspended pending investigation of unauthorized fee complaints (Simulated).',
          isSimulated: true,
          verifiedAt: null,
        },
      ];

      const insertedCompanies = await db
        .insert(companies)
        .values(companySeed)
        .returning();

      for (const comp of insertedCompanies.slice(0, 5)) {
        await db.insert(companyVerificationDocuments).values({
          companyId: comp.id,
          documentType: 'Certificate of Incorporation (CIN)',
          fileName: `${comp.emailDomain.split('.')[0]}_cin_certificate.pdf`,
          fileSize: 248120,
          sha256Hash: crypto
            .createHash('sha256')
            .update(`cin-${comp.emailDomain}`)
            .digest('hex'),
          storagePath: `simulated/company_docs/${comp.id}_cin.pdf`,
          status: comp.verificationStatus === 'VERIFIED' ? 'APPROVED' : 'PENDING',
          reviewNotes: 'Simulated incorporation document for hackathon showcase.',
          uploadedByUserId: comp.adminUserId,
        });
      }

      // 4. 5 HR Accounts
      const hrSeed = [
        {
          uid: 'demo-hr-1',
          email: 'hr@vanguardcloud.demo',
          name: 'Meera Nair',
          companyId: insertedCompanies[0].id,
          designation: 'Senior Talent Acquisition Partner',
          employeeId: 'VCS-HR-104',
          status: 'VERIFIED',
        },
        {
          uid: 'demo-hr-2',
          email: 'talent@meridianfintech.demo',
          name: 'Siddharth Rao',
          companyId: insertedCompanies[1].id,
          designation: 'Lead Technical Recruiter',
          employeeId: 'MFL-HR-208',
          status: 'VERIFIED',
        },
        {
          uid: 'demo-hr-3',
          email: 'careers@kestrelsemi.demo',
          name: 'Priya Menon',
          companyId: insertedCompanies[2].id,
          designation: 'HR Operations Manager',
          employeeId: 'KSI-HR-077',
          status: 'VERIFIED',
        },
        {
          uid: 'demo-hr-4',
          email: 'hr@solsticebio.demo',
          name: 'Kabir Malhotra',
          companyId: insertedCompanies[3].id,
          designation: 'People Operations Lead',
          employeeId: 'SBA-HR-041',
          status: 'VERIFIED',
        },
        {
          uid: 'demo-hr-5',
          email: 'hr@apexrobotics.demo',
          name: 'Divya Krishnan',
          companyId: insertedCompanies[7].id,
          designation: 'Recruitment Specialist',
          employeeId: 'ARA-HR-012',
          status: 'PENDING',
        },
      ];

      const insertedHrs: Array<{ id: number; email: string; name: string; companyId: number }> = [];
      for (const hr of hrSeed) {
        const [u] = await db
          .insert(users)
          .values({
            uid: hr.uid,
            email: hr.email,
            passwordHash: demoHash,
            name: hr.name,
            role: 'HR',
            isDemo: true,
            isActive: true,
          })
          .returning();

        await db.insert(hrProfiles).values({
          userId: u.id,
          companyId: hr.companyId,
          corporateEmail: hr.email,
          designation: hr.designation,
          employeeId: hr.employeeId,
          verificationStatus: hr.status,
          verifiedByUserId: platformAdmin.id,
        });

        insertedHrs.push({
          id: u.id,
          email: u.email,
          name: u.name,
          companyId: hr.companyId,
        });
      }

      // 5. 15 Candidate Accounts + Profiles
      const candidateNames = [
        ['Aarav Sharma', 'candidate@offertrust.demo', 'Software Engineer II', 'Bengaluru', 4],
        ['Ishita Verma', 'ishita.verma@offertrust.demo', 'Backend Engineer', 'Hyderabad', 3],
        ['Rohan Mehta', 'rohan.mehta@offertrust.demo', 'Data Scientist', 'Mumbai', 5],
        ['Sneha Patil', 'sneha.patil@offertrust.demo', 'Product Designer', 'Pune', 3],
        ['Aditya Joshi', 'aditya.joshi@offertrust.demo', 'DevOps Engineer', 'Bengaluru', 4],
        ['Neha Gupta', 'neha.gupta@offertrust.demo', 'Frontend Engineer', 'Gurugram', 2],
        ['Karthik Reddy', 'karthik.reddy@offertrust.demo', 'VLSI Design Engineer', 'Hyderabad', 6],
        ['Pooja Iyer', 'pooja.iyer@offertrust.demo', 'Security Analyst', 'Chennai', 3],
        ['Varun Kapoor', 'varun.kapoor@offertrust.demo', 'ML Engineer', 'Bengaluru', 5],
        ['Tanya Bose', 'tanya.bose@offertrust.demo', 'QA Automation Lead', 'Kolkata', 4],
        ['Nikhil Hegde', 'nikhil.hegde@offertrust.demo', 'Cloud Architect', 'Bengaluru', 7],
        ['Riya Sen', 'riya.sen@offertrust.demo', 'Business Analyst', 'Mumbai', 2],
        ['Arjun Bansal', 'arjun.bansal@offertrust.demo', 'Full Stack Developer', 'Noida', 3],
        ['Kavya Pillai', 'kavya.pillai@offertrust.demo', 'Bioinformatics Associate', 'Gurugram', 2],
        ['Devansh Tiwari', 'devansh.tiwari@offertrust.demo', 'Graduate Engineer Trainee', 'Pune', 1],
      ] as const;

      const insertedCandidates: Array<{ id: number; name: string; email: string }> = [];
      for (let i = 0; i < candidateNames.length; i++) {
        const [name, email, title, location, exp] = candidateNames[i];
        const [u] = await db
          .insert(users)
          .values({
            uid: `demo-candidate-${i + 1}`,
            email,
            passwordHash: demoHash,
            name,
            role: 'CANDIDATE',
            isDemo: true,
            isActive: true,
          })
          .returning();

        await db.insert(candidateProfiles).values({
          userId: u.id,
          phone: `+91-98000-001${String(i + 10).padStart(2, '0')}`,
          location,
          currentTitle: title,
          experienceYears: exp,
          skills: 'TypeScript, Distributed Systems, PostgreSQL, Cloud Architecture',
          bio: 'Simulated candidate profile created for OfferTrust demonstration.',
        });

        insertedCandidates.push({ id: u.id, name, email });
      }

      // 6. Sample Offer Letters (Official HR records + Verified + Suspicious + Duplicate + Pending + Unverified)
      const hashVerified = crypto
        .createHash('sha256')
        .update('sim-verified-offer-aarav-vanguard-2026')
        .digest('hex');
      const hashMeridian = crypto
        .createHash('sha256')
        .update('sim-verified-offer-ishita-meridian-2026')
        .digest('hex');
      const hashSuspicious = crypto
        .createHash('sha256')
        .update('sim-suspicious-offer-scam-fee-2026')
        .digest('hex');
      const hashDuplicate = crypto
        .createHash('sha256')
        .update('sim-duplicate-offer-template-2026')
        .digest('hex');
      const hashPending = crypto
        .createHash('sha256')
        .update('sim-pending-offer-apex-robotics-2026')
        .digest('hex');
      const hashUnverified = crypto
        .createHash('sha256')
        .update('sim-unverified-offer-unknown-startup-2026')
        .digest('hex');

      // Official HR Record #1 (Issued by Meera Nair @ Vanguard Cloud)
      const [officialOffer1] = await db
        .insert(offerLetters)
        .values({
          uploaderUserId: insertedHrs[0].id,
          uploaderRole: 'HR',
          companyId: insertedCompanies[0].id,
          isOfficialRecord: true,
          fileName: 'Vanguard_Official_Offer_Aarav_Sharma.pdf',
          fileSize: 184220,
          storagePath: 'simulated/offers/official_1.pdf',
          sha256Hash: hashVerified,
          extractedText:
            'Vanguard Cloud Systems Pvt Ltd. Official Employment Offer for Aarav Sharma. Role: Software Engineer II. Annual CTC: INR 2400000 (Fixed: 2040000, Variable: 360000). Joining Date: 2026-12-15. HR Contact: Meera Nair (hr@vanguardcloud.demo). Authorized Signatory.',
          extractionMethod: 'PDF_JS',
          candidateName: 'Aarav Sharma',
          companyName: 'Vanguard Cloud Systems Pvt Ltd',
          emailDomainFound: 'vanguardcloud.demo',
          hrEmailFound: 'hr@vanguardcloud.demo',
          hrNameFound: 'Meera Nair',
          contactPhoneFound: '+91-80-4100-9200',
          jobDesignation: 'Software Engineer II',
          annualCtc: '2400000.00',
          fixedSalary: '2040000.00',
          variableSalary: '360000.00',
          joiningDate: '2026-12-15',
          location: 'Bengaluru',
          verificationStatus: 'VERIFIED',
          isSimulated: true,
        })
        .returning();

      await db.insert(verificationResults).values({
        offerLetterId: officialOffer1.id,
        finalStatus: 'VERIFIED',
        domainVerified: true,
        companyRecordMatched: true,
        officialOfferMatched: true,
        duplicateDetected: false,
        signaturePresent: true,
        anomalyIndicators: [],
        aiSummary:
          'Official HR-issued record stored in OfferTrust registry by verified HR partner Meera Nair (hr@vanguardcloud.demo).',
        matchedCompanyData: {
          companyName: insertedCompanies[0].name,
          emailDomain: insertedCompanies[0].emailDomain,
          cinNumber: insertedCompanies[0].cinNumber,
          verificationStatus: 'VERIFIED',
        },
        reviewedByUserId: insertedHrs[0].id,
      });

      await db.insert(documentHashes).values({
        sha256Hash: hashVerified,
        offerLetterId: officialOffer1.id,
        uploaderUserId: insertedHrs[0].id,
        companyName: 'Vanguard Cloud Systems Pvt Ltd',
        candidateName: 'Aarav Sharma',
        annualCtc: '2400000',
        joiningDate: '2026-12-15',
      });

      // Candidate Verified Offer #2 (Meridian FinTech)
      const [officialOffer2] = await db
        .insert(offerLetters)
        .values({
          uploaderUserId: insertedHrs[1].id,
          uploaderRole: 'HR',
          companyId: insertedCompanies[1].id,
          isOfficialRecord: true,
          fileName: 'Meridian_Offer_Ishita_Verma.pdf',
          fileSize: 172900,
          storagePath: 'simulated/offers/official_2.pdf',
          sha256Hash: hashMeridian,
          extractedText:
            'Meridian FinTech Labs Ltd. Offer of Employment to Ishita Verma. Designation: Backend Engineer. Total CTC: INR 2150000. Joining Date: 2027-01-04. HR: Siddharth Rao (talent@meridianfintech.demo).',
          extractionMethod: 'PDF_JS',
          candidateName: 'Ishita Verma',
          companyName: 'Meridian FinTech Labs Ltd',
          emailDomainFound: 'meridianfintech.demo',
          hrEmailFound: 'talent@meridianfintech.demo',
          hrNameFound: 'Siddharth Rao',
          jobDesignation: 'Backend Engineer',
          annualCtc: '2150000.00',
          fixedSalary: '1850000.00',
          variableSalary: '300000.00',
          joiningDate: '2027-01-04',
          location: 'Mumbai',
          verificationStatus: 'VERIFIED',
          isSimulated: true,
        })
        .returning();

      await db.insert(verificationResults).values({
        offerLetterId: officialOffer2.id,
        finalStatus: 'VERIFIED',
        domainVerified: true,
        companyRecordMatched: true,
        officialOfferMatched: true,
        duplicateDetected: false,
        signaturePresent: true,
        anomalyIndicators: [],
        aiSummary:
          'Matched against verified corporate domain meridianfintech.demo and official HR issuance record.',
        matchedCompanyData: {
          companyName: insertedCompanies[1].name,
          emailDomain: insertedCompanies[1].emailDomain,
          cinNumber: insertedCompanies[1].cinNumber,
          verificationStatus: 'VERIFIED',
        },
        reviewedByUserId: insertedHrs[1].id,
      });

      await db.insert(documentHashes).values({
        sha256Hash: hashMeridian,
        offerLetterId: officialOffer2.id,
        uploaderUserId: insertedHrs[1].id,
        companyName: 'Meridian FinTech Labs Ltd',
        candidateName: 'Ishita Verma',
        annualCtc: '2150000',
        joiningDate: '2027-01-04',
      });

      // Suspicious Offer (Candidate uploaded a scam offer impersonating Vanguard Cloud with gmail + security deposit)
      const [suspiciousOffer] = await db
        .insert(offerLetters)
        .values({
          uploaderUserId: insertedCandidates[0].id,
          uploaderRole: 'CANDIDATE',
          companyId: insertedCompanies[0].id,
          isOfficialRecord: false,
          fileName: 'Vanguard_Cloud_Urgent_Offer_Letter.pdf',
          fileSize: 112400,
          storagePath: 'simulated/offers/suspicious_1.pdf',
          sha256Hash: hashSuspicious,
          extractedText:
            'Offer Letter from Vanguard Cloud Systems. Candidate: Aarav Sharma. Role: Principal Cloud Architect. CTC: INR 4800000. Please reply to vanguard.hiring.desk@gmail.com and pay a refundable security deposit of INR 8500 for laptop dispatch before joining.',
          extractionMethod: 'OCR_TESSERACT',
          candidateName: 'Aarav Sharma',
          companyName: 'Vanguard Cloud Systems',
          emailDomainFound: 'gmail.com',
          hrEmailFound: 'vanguard.hiring.desk@gmail.com',
          hrNameFound: 'Rajesh Kumar',
          jobDesignation: 'Principal Cloud Architect',
          annualCtc: '4800000.00',
          fixedSalary: '4800000.00',
          variableSalary: '0.00',
          joiningDate: '2026-12-05',
          location: 'Remote',
          verificationStatus: 'SUSPICIOUS',
          isSimulated: true,
        })
        .returning();

      await db.insert(verificationResults).values({
        offerLetterId: suspiciousOffer.id,
        finalStatus: 'SUSPICIOUS',
        domainVerified: false,
        companyRecordMatched: true,
        officialOfferMatched: false,
        duplicateDetected: false,
        signaturePresent: false,
        anomalyIndicators: [
          {
            code: 'FREE_EMAIL_DOMAIN',
            severity: 'CRITICAL',
            title: 'Consumer webmail domain used for HR contact',
            detail:
              'Document lists vanguard.hiring.desk@gmail.com instead of verified corporate domain vanguardcloud.demo.',
          },
          {
            code: 'PAYMENT_DEMAND',
            severity: 'CRITICAL',
            title: 'Advance refundable deposit requested',
            detail:
              'Contains payment demand ("refundable security deposit of INR 8500 for laptop dispatch"), a strong recruitment fraud indicator.',
          },
          {
            code: 'MISSING_SIGNATURE',
            severity: 'MEDIUM',
            title: 'Authorized signatory block missing',
            detail:
              'No verifiable signatory or corporate CIN reference matches Vanguard Cloud Systems.',
          },
        ],
        aiSummary:
          'High-risk impersonation detected. Email domain gmail.com does not match verified domain vanguardcloud.demo and document requests an upfront laptop deposit.',
        matchedCompanyData: {
          companyName: insertedCompanies[0].name,
          emailDomain: insertedCompanies[0].emailDomain,
          cinNumber: insertedCompanies[0].cinNumber,
          verificationStatus: 'VERIFIED',
        },
      });

      await db.insert(documentHashes).values({
        sha256Hash: hashSuspicious,
        offerLetterId: suspiciousOffer.id,
        uploaderUserId: insertedCandidates[0].id,
        companyName: 'Vanguard Cloud Systems',
        candidateName: 'Aarav Sharma',
        annualCtc: '4800000',
        joiningDate: '2026-12-05',
      });

      // Duplicate Offer Pair
      const [dupOriginal] = await db
        .insert(offerLetters)
        .values({
          uploaderUserId: insertedCandidates[2].id,
          uploaderRole: 'CANDIDATE',
          companyId: insertedCompanies[2].id,
          isOfficialRecord: false,
          fileName: 'Kestrel_Semi_Offer_BatchA.pdf',
          fileSize: 158000,
          storagePath: 'simulated/offers/dup_orig.pdf',
          sha256Hash: hashDuplicate,
          extractedText:
            'Kestrel Semiconductor India. Offer for Rohan Mehta. Role: Data Scientist. CTC: 1950000. Joining: 2027-01-11. Contact: careers@kestrelsemi.demo.',
          extractionMethod: 'PDF_JS',
          candidateName: 'Rohan Mehta',
          companyName: 'Kestrel Semiconductor India',
          emailDomainFound: 'kestrelsemi.demo',
          hrEmailFound: 'careers@kestrelsemi.demo',
          hrNameFound: 'Priya Menon',
          jobDesignation: 'Data Scientist',
          annualCtc: '1950000.00',
          fixedSalary: '1700000.00',
          variableSalary: '250000.00',
          joiningDate: '2027-01-11',
          location: 'Hyderabad',
          verificationStatus: 'PENDING_REVIEW',
          isSimulated: true,
        })
        .returning();

      await db.insert(verificationResults).values({
        offerLetterId: dupOriginal.id,
        finalStatus: 'PENDING_REVIEW',
        domainVerified: true,
        companyRecordMatched: true,
        officialOfferMatched: false,
        duplicateDetected: false,
        signaturePresent: true,
        anomalyIndicators: [],
        aiSummary:
          'Corporate domain kestrelsemi.demo matches verified registry; awaiting official HR record confirmation.',
        matchedCompanyData: {
          companyName: insertedCompanies[2].name,
          emailDomain: insertedCompanies[2].emailDomain,
          verificationStatus: 'VERIFIED',
        },
      });

      await db.insert(documentHashes).values({
        sha256Hash: hashDuplicate,
        offerLetterId: dupOriginal.id,
        uploaderUserId: insertedCandidates[2].id,
        companyName: 'Kestrel Semiconductor India',
        candidateName: 'Rohan Mehta',
        annualCtc: '1950000',
        joiningDate: '2027-01-11',
      });

      const [dupCopy] = await db
        .insert(offerLetters)
        .values({
          uploaderUserId: insertedCandidates[0].id,
          uploaderRole: 'CANDIDATE',
          companyId: insertedCompanies[2].id,
          isOfficialRecord: false,
          fileName: 'Kestrel_Semi_Offer_Forwarded.pdf',
          fileSize: 158000,
          storagePath: 'simulated/offers/dup_copy.pdf',
          sha256Hash: hashDuplicate,
          extractedText:
            'Kestrel Semiconductor India. Offer for Rohan Mehta. Role: Data Scientist. CTC: 1950000. Joining: 2027-01-11. Contact: careers@kestrelsemi.demo.',
          extractionMethod: 'PDF_JS',
          candidateName: 'Rohan Mehta',
          companyName: 'Kestrel Semiconductor India',
          emailDomainFound: 'kestrelsemi.demo',
          hrEmailFound: 'careers@kestrelsemi.demo',
          hrNameFound: 'Priya Menon',
          jobDesignation: 'Data Scientist',
          annualCtc: '1950000.00',
          fixedSalary: '1700000.00',
          variableSalary: '250000.00',
          joiningDate: '2027-01-11',
          location: 'Hyderabad',
          verificationStatus: 'DUPLICATE',
          isSimulated: true,
        })
        .returning();

      await db.insert(verificationResults).values({
        offerLetterId: dupCopy.id,
        finalStatus: 'DUPLICATE',
        domainVerified: true,
        companyRecordMatched: true,
        officialOfferMatched: false,
        duplicateDetected: true,
        duplicateOfOfferId: dupOriginal.id,
        signaturePresent: true,
        anomalyIndicators: [
          {
            code: 'SHA256_EXACT_DUPLICATE',
            severity: 'HIGH',
            title: 'Identical SHA-256 document fingerprint detected',
            detail: `This exact PDF binary matches an earlier submission (#${dupOriginal.id}). Duplicate offer letters across multiple candidates indicate recycled template fraud.`,
          },
        ],
        aiSummary:
          'Exact SHA-256 hash collision detected against previously submitted offer document.',
        matchedCompanyData: {
          companyName: insertedCompanies[2].name,
          emailDomain: insertedCompanies[2].emailDomain,
          verificationStatus: 'VERIFIED',
        },
      });

      // Pending Review Offer (Apex Robotics - pending company)
      const [pendingOffer] = await db
        .insert(offerLetters)
        .values({
          uploaderUserId: insertedCandidates[0].id,
          uploaderRole: 'CANDIDATE',
          companyId: insertedCompanies[7].id,
          isOfficialRecord: false,
          fileName: 'Apex_Robotics_Offer_Aarav.pdf',
          fileSize: 141200,
          storagePath: 'simulated/offers/pending_1.pdf',
          sha256Hash: hashPending,
          extractedText:
            'Apex Robotics Automation. Offer for Aarav Sharma. Role: Controls Software Engineer. CTC: 1650000. Joining: 2027-02-01. HR: hr@apexrobotics.demo.',
          extractionMethod: 'PDF_JS',
          candidateName: 'Aarav Sharma',
          companyName: 'Apex Robotics Automation',
          emailDomainFound: 'apexrobotics.demo',
          hrEmailFound: 'hr@apexrobotics.demo',
          hrNameFound: 'Divya Krishnan',
          jobDesignation: 'Controls Software Engineer',
          annualCtc: '1650000.00',
          fixedSalary: '1450000.00',
          variableSalary: '200000.00',
          joiningDate: '2027-02-01',
          location: 'Pune',
          verificationStatus: 'PENDING_REVIEW',
          isSimulated: true,
        })
        .returning();

      await db.insert(verificationResults).values({
        offerLetterId: pendingOffer.id,
        finalStatus: 'PENDING_REVIEW',
        domainVerified: false,
        companyRecordMatched: true,
        officialOfferMatched: false,
        duplicateDetected: false,
        signaturePresent: true,
        anomalyIndicators: [
          {
            code: 'COMPANY_PENDING_VERIFICATION',
            severity: 'LOW',
            title: 'Company verification is currently pending',
            detail:
              'Apex Robotics Automation has submitted registration records and is awaiting admin approval.',
          },
        ],
        aiSummary:
          'Document formatting appears consistent, but issuing company is still pending registry approval.',
        matchedCompanyData: {
          companyName: insertedCompanies[7].name,
          emailDomain: insertedCompanies[7].emailDomain,
          verificationStatus: 'PENDING',
        },
      });

      // Unverified Offer
      const [unverifiedOffer] = await db
        .insert(offerLetters)
        .values({
          uploaderUserId: insertedCandidates[5].id,
          uploaderRole: 'CANDIDATE',
          isOfficialRecord: false,
          fileName: 'Nimbus_Global_Consulting_Offer.pdf',
          fileSize: 98400,
          storagePath: 'simulated/offers/unverified_1.pdf',
          sha256Hash: hashUnverified,
          extractedText:
            'Nimbus Global Consulting. Candidate: Neha Gupta. Role: Associate Consultant. CTC: 1200000. Contact: hr@nimbusconsulting-global.example.',
          extractionMethod: 'PDF_JS',
          candidateName: 'Neha Gupta',
          companyName: 'Nimbus Global Consulting',
          emailDomainFound: 'nimbusconsulting-global.example',
          hrEmailFound: 'hr@nimbusconsulting-global.example',
          jobDesignation: 'Associate Consultant',
          annualCtc: '1200000.00',
          fixedSalary: '1100000.00',
          variableSalary: '100000.00',
          joiningDate: '2027-01-18',
          location: 'Gurugram',
          verificationStatus: 'UNVERIFIED',
          isSimulated: true,
        })
        .returning();

      await db.insert(verificationResults).values({
        offerLetterId: unverifiedOffer.id,
        finalStatus: 'UNVERIFIED',
        domainVerified: false,
        companyRecordMatched: false,
        officialOfferMatched: false,
        duplicateDetected: false,
        signaturePresent: true,
        anomalyIndicators: [
          {
            code: 'UNREGISTERED_COMPANY',
            severity: 'MEDIUM',
            title: 'Issuing company not found in trusted registry',
            detail:
              'Insufficient trusted records to confirm Nimbus Global Consulting or nimbusconsulting-global.example.',
          },
        ],
        aiSummary:
          'No trusted company or official HR record exists for this entity. Treat as unverified until confirmed.',
        matchedCompanyData: null,
      });

      // 7. Consent-based Salary Records
      const salarySeed = [
        {
          userId: insertedCandidates[0].id,
          offerLetterId: officialOffer1.id,
          companyId: insertedCompanies[0].id,
          companyName: 'Vanguard Cloud Systems Pvt Ltd',
          jobDesignation: 'Software Engineer II',
          annualCtc: 2400000,
          fixedSalary: 2040000,
          variableSalary: 360000,
          experienceLevel: 'Mid',
          location: 'Bengaluru',
          verificationStatus: 'VERIFIED',
        },
        {
          userId: insertedCandidates[1].id,
          offerLetterId: officialOffer2.id,
          companyId: insertedCompanies[1].id,
          companyName: 'Meridian FinTech Labs Ltd',
          jobDesignation: 'Backend Engineer',
          annualCtc: 2150000,
          fixedSalary: 1850000,
          variableSalary: 300000,
          experienceLevel: 'Mid',
          location: 'Mumbai',
          verificationStatus: 'VERIFIED',
        },
        {
          userId: insertedCandidates[6].id,
          companyId: insertedCompanies[2].id,
          companyName: 'Kestrel Semiconductor India',
          jobDesignation: 'VLSI Design Engineer',
          annualCtc: 2900000,
          fixedSalary: 2550000,
          variableSalary: 350000,
          experienceLevel: 'Senior',
          location: 'Hyderabad',
          verificationStatus: 'VERIFIED',
        },
        {
          userId: insertedCandidates[8].id,
          companyId: insertedCompanies[4].id,
          companyName: 'Northstar Logistics AI',
          jobDesignation: 'ML Engineer',
          annualCtc: 2750000,
          fixedSalary: 2400000,
          variableSalary: 350000,
          experienceLevel: 'Senior',
          location: 'Chennai',
          verificationStatus: 'VERIFIED',
        },
        {
          userId: insertedCandidates[7].id,
          companyId: insertedCompanies[5].id,
          companyName: 'BluePeak Enterprise Security',
          jobDesignation: 'Security Analyst',
          annualCtc: 1750000,
          fixedSalary: 1550000,
          variableSalary: 200000,
          experienceLevel: 'Mid',
          location: 'Pune',
          verificationStatus: 'VERIFIED',
        },
        {
          userId: insertedCandidates[3].id,
          companyId: insertedCompanies[6].id,
          companyName: 'Crestline Digital Commerce',
          jobDesignation: 'Product Designer',
          annualCtc: 1850000,
          fixedSalary: 1650000,
          variableSalary: 200000,
          experienceLevel: 'Mid',
          location: 'Bengaluru',
          verificationStatus: 'VERIFIED',
        },
        {
          userId: insertedCandidates[10].id,
          companyId: insertedCompanies[0].id,
          companyName: 'Vanguard Cloud Systems Pvt Ltd',
          jobDesignation: 'Cloud Architect',
          annualCtc: 3800000,
          fixedSalary: 3300000,
          variableSalary: 500000,
          experienceLevel: 'Lead',
          location: 'Bengaluru',
          verificationStatus: 'VERIFIED',
        },
        {
          userId: insertedCandidates[14].id,
          companyId: insertedCompanies[1].id,
          companyName: 'Meridian FinTech Labs Ltd',
          jobDesignation: 'Software Engineer I',
          annualCtc: 1350000,
          fixedSalary: 1200000,
          variableSalary: 150000,
          experienceLevel: 'Entry',
          location: 'Mumbai',
          verificationStatus: 'VERIFIED',
        },
      ];

      for (const s of salarySeed) {
        const [rec] = await db
          .insert(salaryRecords)
          .values({
            ...s,
            consentGiven: true,
            isPublic: true,
            isSimulated: true,
          })
          .returning();

        await db.insert(consentRecords).values({
          userId: s.userId,
          salaryRecordId: rec.id,
          consentType: 'SALARY_TRANSPARENCY',
          granted: true,
          ipOrContext: 'simulated_seed_consent',
        });
      }

      // 8. Sample Fraud Reports & Evidence-Backed Suspicious Entity Registry
      const [fr1] = await db
        .insert(fraudReports)
        .values({
          reporterUserId: insertedCandidates[0].id,
          category: 'PAYMENT_SCAM',
          entityName: 'Vanguard Hiring Desk (Impersonation)',
          entityEmailOrDomain: 'vanguard.hiring.desk@gmail.com',
          companyId: insertedCompanies[0].id,
          description:
            'Received an offer letter claiming to be from Vanguard Cloud Systems demanding INR 8,500 via UPI as a refundable laptop security deposit before onboarding.',
          evidenceFileName: 'vanguard_impersonation_email.pdf',
          evidenceHash: hashSuspicious,
          investigationStatus: 'APPROVED_VERIFIED',
          investigatorNotes:
            'Corroborated with Vanguard Cloud Systems official HR; gmail.com sender confirmed unauthorized impersonation (Simulated).',
          assignedAdminId: platformAdmin.id,
          isSimulated: true,
        })
        .returning();

      const [fr2] = await db
        .insert(fraudReports)
        .values({
          reporterUserId: insertedCandidates[4].id,
          category: 'FAKE_HR',
          entityName: 'Global Tech Placements Hub',
          entityEmailOrDomain: 'hr-desk@globaltech-placements-careers.example',
          description:
            'Caller claiming to be an authorized vendor for Kestrel Semiconductor asked for INR 4,999 interview scheduling registration fee.',
          evidenceFileName: 'receipt_request_screenshot.pdf',
          evidenceHash: crypto
            .createHash('sha256')
            .update('sim-fraud-ev-2')
            .digest('hex'),
          investigationStatus: 'APPROVED_VERIFIED',
          investigatorNotes:
            'Multiple corroborated candidate reports with payment demand receipts verified by compliance review (Simulated).',
          assignedAdminId: platformAdmin.id,
          isSimulated: true,
        })
        .returning();

      const [fr3] = await db
        .insert(fraudReports)
        .values({
          reporterUserId: insertedCandidates[9].id,
          category: 'MANIPULATED_DOCUMENT',
          entityName: 'Vertex Talent Staffing LLP',
          entityEmailOrDomain: 'desk@vertextalent-agency.demo',
          companyId: insertedCompanies[9].id,
          description:
            'Issued identical offer letters with altered candidate names and requested training bond fee prior to client interview.',
          investigationStatus: 'UNDER_INVESTIGATION',
          investigatorNotes: 'Requested signed engagement contracts from agency (Simulated).',
          assignedAdminId: platformAdmin.id,
          isSimulated: true,
        })
        .returning();

      const [se1] = await db
        .insert(suspiciousEntityRecords)
        .values({
          entityName: 'Vanguard Hiring Desk (Impersonator)',
          entityType: 'COMPANY_IMPERSONATOR',
          identifier: 'vanguard.hiring.desk@gmail.com',
          severity: 'CRITICAL',
          evidenceCount: 3,
          linkedFraudReportId: fr1.id,
          status: 'ACTIVE_WARNING',
          publicSummary:
            'Verified impersonation of Vanguard Cloud Systems requesting INR 8,500 advance laptop deposit via consumer webmail (Simulated Demo Record).',
          isSimulated: true,
        })
        .returning();

      await db.insert(suspiciousEntityRecords).values({
        entityName: 'Global Tech Placements Hub',
        entityType: 'FRAUDULENT_AGENCY',
        identifier: 'globaltech-placements-careers.example',
        severity: 'HIGH',
        evidenceCount: 2,
        linkedFraudReportId: fr2.id,
        status: 'ACTIVE_WARNING',
        publicSummary:
          'Evidence-verified recruitment fee scam falsely claiming partnership with verified semiconductor employers (Simulated Demo Record).',
        isSimulated: true,
      });

      // 9. Sample Appeal
      await db.insert(appeals).values({
        suspiciousEntityId: se1.id,
        fraudReportId: fr3.id,
        appellantUserId: companyAdmin2.id,
        appellantEmail: 'desk@vertextalent-agency.demo',
        reason: 'Disputing agency suspension and submitting vendor authorization records',
        supportingStatement:
          'We have updated our onboarding fee policy and request re-evaluation of our staffing agency standing (Simulated Demo Appeal).',
        status: 'PENDING',
      });

      // 10. Notifications for demo users
      await db.insert(notifications).values([
        {
          userId: insertedCandidates[0].id,
          title: 'Suspicious Offer Alert: Vanguard_Cloud_Urgent_Offer_Letter.pdf',
          message:
            'Critical warning: Consumer email domain gmail.com and advance laptop deposit request detected.',
          type: 'FRAUD',
          linkPath: `/offers/${suspiciousOffer.id}`,
        },
        {
          userId: insertedCandidates[0].id,
          title: 'Duplicate Document Detected',
          message:
            'Kestrel_Semi_Offer_Forwarded.pdf matches an existing SHA-256 fingerprint in OfferTrust.',
          type: 'DUPLICATE',
          linkPath: `/offers/${dupCopy.id}`,
        },
        {
          userId: insertedHrs[0].id,
          title: 'Impersonation Report Verified',
          message:
            'Platform compliance verified an impersonation alert targeting vanguardcloud.demo.',
          type: 'COMPANY',
          linkPath: '/fraud-reporting',
        },
        {
          userId: platformAdmin.id,
          title: '2 Company Verifications & 1 Appeal Pending',
          message:
            'Apex Robotics Automation and Horizon CleanEnergy Grid are awaiting registry review.',
          type: 'SYSTEM',
          linkPath: '/dashboard/admin',
        },
      ]);

      // 11. Initial Audit Logs
      await db.insert(auditLogs).values([
        {
          userId: platformAdmin.id,
          userEmail: platformAdmin.email,
          userRole: 'PLATFORM_ADMIN',
          action: 'APPROVE_COMPANY_VERIFICATION',
          targetType: 'COMPANY',
          targetId: String(insertedCompanies[0].id),
          reason: 'Verified CIN registration and official corporate email domain (Simulated Seed).',
          metadata: { companyName: insertedCompanies[0].name },
        },
        {
          userId: platformAdmin.id,
          userEmail: platformAdmin.email,
          userRole: 'PLATFORM_ADMIN',
          action: 'PUBLISH_SUSPICIOUS_ENTITY',
          targetType: 'SUSPICIOUS_ENTITY',
          targetId: String(se1.id),
          reason: 'Evidence corroborated with corporate HR and payment demand document hash (Simulated Seed).',
          metadata: { identifier: se1.identifier },
        },
      ]);
    } catch (err) {
      console.error('Demo seeding failed:', err);
      seedPromise = null;
      throw err;
    }
  })();

  return seedPromise;
}
