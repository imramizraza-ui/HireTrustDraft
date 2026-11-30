import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';

export function AboutPage({ navigate }: { navigate: (path: string) => void }) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="max-w-[1140px] mx-auto px-4 sm:px-6 py-12 space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6 space-y-4">
          <div className="text-sm font-medium text-teal-700">
            About OfferTrust · PromptWars 2026 Initiative
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-navy-900 font-display tracking-tight">
            Restoring Verifiable Trust to Digital Recruitment
          </h1>
          <p className="text-slate-600 leading-relaxed">
            Recruitment fraud affects hundreds of thousands of job seekers
            every year through forged offer letters, domain spoofing, fake
            staffing agencies, and advance-fee scams. OfferTrust unites
            cryptographic document fingerprinting, AI-assisted forensic triage,
            and authoritative employer verification in one transparent platform.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('/verify-offer')}
              className="px-5 py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold cursor-pointer"
            >
              Verify an Offer Letter
            </button>
            <button
              type="button"
              onClick={() => navigate('/contact')}
              className="px-5 py-2.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-800 text-sm font-semibold cursor-pointer"
            >
              Contact Compliance Team
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          {!imgFailed ? (
            <div className="rounded-xl overflow-hidden border border-slate-200 aspect-[4/3]">
              <img
                src="/src/assets/images/about_compliance_studio_1796026374659.jpg"
                alt="OfferTrust compliance and verification operations"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-100 aspect-[4/3] flex items-center justify-center">
              <ShieldCheck className="w-12 h-12 text-navy-900" />
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <h2 className="text-lg font-semibold text-navy-900 font-display">
            Never AI-Only Decisions
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            AI identifies linguistic scams, domain anomalies, and metadata
            inconsistencies, but OfferTrust never marks an offer VERIFIED
            without matching verified company records and official HR records.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <h2 className="text-lg font-semibold text-navy-900 font-display">
            Candidate Consent First
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Salary benchmarks are aggregated solely from explicit candidate
            opt-in disclosures with instant consent withdrawal controls and zero
            public exposure of private PDFs.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <h2 className="text-lg font-semibold text-navy-900 font-display">
            Evidence-Backed Fraud Watch
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Entities are never publicly blacklisted from unverified claims.
            Every registry warning requires compliance review, evidence logs,
            and an accessible appeal path.
          </p>
        </div>
      </div>
    </div>
  );
}
