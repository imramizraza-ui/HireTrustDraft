import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileSearch,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { apiRequest } from '../lib/api';

interface OverviewStats {
  totalCandidates: number;
  totalCompanies: number;
  verifiedCompanies: number;
  uploadedOffers: number;
  verifiedOffers: number;
  suspiciousOffers: number;
  duplicateOffers: number;
  pendingRequests: number;
  fraudReportsUnderInvestigation: number;
  publicSalaryRecords: number;
}

export function LandingPage({
  navigate,
}: {
  navigate: (path: string) => void;
}) {
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [docImgFailed, setDocImgFailed] = useState(false);

  useEffect(() => {
    apiRequest<OverviewStats>('/api/stats/overview')
      .then(setStats)
      .catch(() => {
        // Leave null if offline
      });
  }, []);

  return (
    <div className="bg-slate-50">
      {/* Hero Section */}
      <section className="bg-navy-950 text-white border-b border-navy-800">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="text-sm font-medium text-teal-400">
                Recruitment Verification · Company Registry · Salary Transparency
              </div>

              <h1
                className="font-bold tracking-tight text-white font-display leading-[1.08]"
                style={{
                  fontSize: 'clamp(2.25rem, 4vw, 3.6rem)',
                  textWrap: 'balance',
                }}
              >
                Your Career Deserves Verified Opportunities.
              </h1>

              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                OfferTrust makes recruitment safer through intelligent offer
                letter verification, trusted company records, and transparent
                recruitment information.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/verify-offer')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-slate-600 hover:border-slate-400 text-slate-100 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Verify Offer Letter</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              {!heroImgFailed ? (
                <div className="w-full rounded-xl overflow-hidden border border-navy-800 bg-navy-900 aspect-video lg:aspect-auto lg:min-h-[380px]">
                  <img
                    src="/src/assets/images/hero_offertrust_verification_1796026376366.jpg"
                    alt="OfferTrust verification headquarters and corporate trust hub"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="w-full rounded-xl border border-navy-800 bg-navy-900 p-8 flex flex-col justify-center items-center text-center min-h-[340px]">
                  <ShieldCheck className="w-12 h-12 text-teal-400 mb-3" />
                  <div className="text-lg font-semibold text-white">
                    Cryptographic & Registry Offer Verification
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Live Platform Statistics Strip */}
          <div className="mt-14 pt-8 border-t border-navy-800 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <div className="text-2xl sm:text-3xl font-bold text-white font-mono tabular-nums">
                {stats ? stats.totalCandidates : '—'}
              </div>
              <div className="text-xs sm:text-sm text-slate-400 mt-1">
                Registered Candidates
              </div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-bold text-teal-400 font-mono tabular-nums">
                {stats ? stats.verifiedCompanies : '—'}
              </div>
              <div className="text-xs sm:text-sm text-slate-400 mt-1">
                Verified Employers (of {stats ? stats.totalCompanies : '—'})
              </div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-bold text-white font-mono tabular-nums">
                {stats ? stats.uploadedOffers : '—'}
              </div>
              <div className="text-xs sm:text-sm text-slate-400 mt-1">
                Offer Letters Analyzed
              </div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-bold text-amber-400 font-mono tabular-nums">
                {stats ? stats.suspiciousOffers + stats.duplicateOffers : '—'}
              </div>
              <div className="text-xs sm:text-sm text-slate-400 mt-1">
                Flagged Suspicious & Duplicates
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Start by Role */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-12">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-navy-900 font-display">
                Quick Start by Role
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Jump directly into your workflow or test any portal in seconds
                using simulated demo accounts.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="text-xs font-semibold text-teal-700 hover:underline whitespace-nowrap cursor-pointer"
            >
              Open Demo Login Hub →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                role: 'Job Candidates',
                action: 'Upload & Verify Offer PDF',
                desc: 'Detect fake HR emails, advance deposit scams, and duplicate letters.',
                path: '/verify-offer',
              },
              {
                role: 'HR Professionals',
                action: 'Issue Official Offer Records',
                desc: 'Register company-issued offers so candidates verify against trusted truth.',
                path: '/login',
              },
              {
                role: 'Company Admins',
                action: 'Verify Corporate Domain & CIN',
                desc: 'Approve official HR accounts and protect your employer brand.',
                path: '/companies',
              },
              {
                role: 'Compensation & Fraud Watch',
                action: 'Explore Benchmarks & Alerts',
                desc: 'Compare consented salaries and check verified impersonation warnings.',
                path: '/salaries',
              },
            ].map((card) => (
              <button
                key={card.role}
                type="button"
                onClick={() => navigate(card.path)}
                className="text-left p-4 rounded-xl border border-slate-200 hover:border-teal-600 hover:bg-slate-50/70 transition-colors space-y-1.5 cursor-pointer"
              >
                <div className="text-xs font-semibold text-teal-700">
                  {card.role}
                </div>
                <div className="text-sm font-bold text-navy-900">
                  {card.action}
                </div>
                <div className="text-xs text-slate-600 leading-relaxed">
                  {card.desc}
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
        <div className="max-w-2xl mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold text-navy-900 font-display tracking-tight">
            How Offer Verification Works
          </h2>
          <p className="text-slate-600 mt-2 leading-relaxed">
            AI signals never stand alone. Every uploaded PDF is checked across
            cryptographic hashes, official domain registries, and verified HR
            issuance records.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              num: '01. Upload & Extract',
              desc: 'Upload your offer PDF. PDF.js extracts embedded text while Tesseract.js OCR automatically reads scanned pages.',
            },
            {
              num: '02. SHA-256 Fingerprinting',
              desc: 'A cryptographic SHA-256 digest detects exact duplicate files and recycled scam templates across submissions.',
            },
            {
              num: '03. AI Anomaly Forensics',
              desc: 'Server-side AI identifies consumer email domains, advance payment demands, missing signatories, and CTC mismatches.',
            },
            {
              num: '04. Trusted Record Match',
              desc: 'Matched against verified corporate domains, CIN registrations, and HR-uploaded official offers before issuing status.',
            },
          ].map((step) => (
            <div
              key={step.num}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-2"
            >
              <h3 className="text-base font-semibold text-navy-900 font-display">
                {step.num}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Key Features Asymmetric Grid */}
      <section className="bg-white border-y border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-navy-900 font-display tracking-tight">
                  Built to Stop Offer Fraud Before Joining Day
                </h2>
                <p className="text-slate-600 mt-3 leading-relaxed">
                  Candidates often resign from current jobs or pay fake
                  onboarding deposits before discovering an offer letter was
                  forged. OfferTrust closes that trust gap.
                </p>
              </div>

              {!docImgFailed ? (
                <div className="rounded-xl overflow-hidden border border-slate-200 aspect-[4/3]">
                  <img
                    src="/src/assets/images/feature_document_forensics_1796026374420.jpg"
                    alt="Official employment agreement inspection"
                    referrerPolicy="no-referrer"
                    onError={() => setDocImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-100 aspect-[4/3] flex items-center justify-center">
                  <FileSearch className="w-10 h-10 text-navy-900" />
                </div>
              )}
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
                <div className="space-y-3">
                  <Building2 className="w-6 h-6 text-teal-600" />
                  <h3 className="text-lg font-semibold text-navy-900 font-display">
                    Verified Company Registry
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Employers register official corporate email domains, CIN
                    identifiers, and authorized HR contacts reviewed by platform
                    administrators.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/companies')}
                  className="mt-5 text-sm font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Browse verified companies</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
                <div className="space-y-3">
                  <Wallet className="w-6 h-6 text-teal-600" />
                  <h3 className="text-lg font-semibold text-navy-900 font-display">
                    Consent-Based Salary Benchmarks
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Candidates opt in explicitly to share anonymized CTC, fixed,
                    and variable pay data—and can withdraw consent at any time.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/salaries')}
                  className="mt-5 text-sm font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Explore salary insights</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
                <div className="space-y-3">
                  <ShieldAlert className="w-6 h-6 text-teal-600" />
                  <h3 className="text-lg font-semibold text-navy-900 font-display">
                    Evidence-Backed Fraud Reporting
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Report payment scams, fake HR callers, and impersonated
                    domains. No entity is publicly flagged without corroborated
                    evidence and appeal rights.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/fraud-reporting')}
                  className="mt-5 text-sm font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>View fraud watch registry</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
                <div className="space-y-3">
                  <Lock className="w-6 h-6 text-teal-600" />
                  <h3 className="text-lg font-semibold text-navy-900 font-display">
                    Strict Document Privacy & RBAC
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Candidate PDFs are never exposed publicly. Only authorized HR
                    of the issuing company or compliance admins can audit
                    matched records.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/privacy')}
                  className="mt-5 text-sm font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Read data privacy policy</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Recruitment Fraud Awareness */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
        <div className="bg-navy-900 text-white rounded-2xl p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-3">
            <h2 className="text-2xl font-bold font-display">
              Common Recruitment Scam Signals We Flag Automatically
            </h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              Fraudulent recruiters frequently use lookalike domains, free
              webmail addresses, recycled offer PDFs, or urgent requests for
              refundable laptop and background-check deposits.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-sm text-slate-200">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
                <span>Free webmail domains pretending to be corporate HR</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
                <span>Upfront security deposits or equipment fees</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
                <span>Identical PDF hashes sent to multiple candidates</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
                <span>CTC figures deviating from official HR records</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 flex lg:justify-end">
            <button
              type="button"
              onClick={() => navigate('/verify-offer')}
              className="px-6 py-3 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Run Free Offer Check
            </button>
          </div>
        </div>
      </section>

      {/* Demo-labeled Testimonials */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pb-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-bold text-navy-900 font-display">
              How Stakeholders Use OfferTrust
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Clearly labeled simulated feedback illustrating candidate, HR, and
              company verification workflows.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              quote:
                'Before resigning, I ran my PDF through OfferTrust and caught a gmail.com HR address demanding an INR 8,500 laptop deposit.',
              name: 'Aarav Sharma',
              meta: 'Software Engineer · Simulated Demo Testimonial',
            },
            {
              quote:
                'Uploading official issued offer records lets candidates verify authenticity immediately without leaking private offer PDFs.',
              name: 'Meera Nair',
              meta: 'Talent Partner, Vanguard Cloud · Simulated Demo Testimonial',
            },
            {
              quote:
                'When impersonators targeted our corporate brand, evidence-backed reporting and audit logs let us alert candidates within hours.',
              name: 'Vikram Deshmukh',
              meta: 'Company Administrator · Simulated Demo Testimonial',
            },
          ].map((item) => (
            <div
              key={item.name}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-4"
            >
              <p className="text-sm text-slate-700 leading-relaxed">
                “{item.quote}”
              </p>
              <div className="pt-3 border-t border-slate-100">
                <div className="text-sm font-semibold text-navy-900">
                  {item.name}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">{item.meta}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
