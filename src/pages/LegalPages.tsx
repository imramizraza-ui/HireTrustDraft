import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export function ContactPage() {
  const { token, user } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/contact', {
        method: 'POST',
        token,
        body: { name, email, subject, message },
      });
      setSuccess(res.message);
      setSubject('');
      setMessage('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-navy-900 font-display">
          Contact Us
        </h1>
        <p className="text-slate-600 mt-2">
          Reach our trust, employer verification, or compliance team regarding
          account verification, fraud appeals, or data inquiries.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <div className="text-xs font-semibold text-slate-500">
              Compliance & Appeals
            </div>
            <div className="text-sm font-medium text-navy-900 mt-1">
              compliance@offertrust.org
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500">
              Employer Onboarding
            </div>
            <div className="text-sm font-medium text-navy-900 mt-1">
              employers@offertrust.org
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500">
              Privacy Requests
            </div>
            <div className="text-sm font-medium text-navy-900 mt-1">
              privacy@offertrust.org
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="md:col-span-2 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}
          {success && (
            <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-sm text-teal-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Subject
            </label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Corporate domain verification inquiry"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Message
            </label>
            <textarea
              required
              rows={4}
              minLength={10}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-12 space-y-6">
      <h1 className="text-3xl font-bold text-navy-900 font-display">
        Privacy Policy
      </h1>
      <p className="text-sm text-slate-500">
        Effective Date: November 30, 2026 · OfferTrust Governance
      </p>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 text-sm text-slate-700 leading-relaxed">
        <section className="space-y-1.5">
          <h2 className="text-base font-semibold text-navy-900">
            1. Confidential Document Handling
          </h2>
          <p>
            Uploaded offer letter PDFs are stored strictly for automated and
            authorized verification. Candidate documents are never published or
            shared with third parties or unauthorized users.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-semibold text-navy-900">
            2. Cryptographic Hashing & Duplicate Prevention
          </h2>
          <p>
            OfferTrust computes SHA-256 fingerprints of uploaded PDFs to detect
            identical recycled documents. Duplicate alerts notify the submitting
            user without disclosing private files belonging to other candidates.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-semibold text-navy-900">
            3. Explicit Consent for Salary Transparency
          </h2>
          <p>
            Compensation data appears in public benchmarks only when a
            candidate checks explicit consent. Every consent grant and
            withdrawal is timestamped, and withdrawing consent immediately
            removes the record from public charts and tables.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-semibold text-navy-900">
            4. Data Retention & Deletion
          </h2>
          <p>
            Candidates may delete their uploaded offer records directly from
            their Verification History at any time, permanently removing the
            record and associated hash reference from active verification views.
          </p>
        </section>
      </div>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-12 space-y-6">
      <h1 className="text-3xl font-bold text-navy-900 font-display">
        Terms and Conditions
      </h1>
      <p className="text-sm text-slate-500">
        Effective Date: November 30, 2026 · OfferTrust Portal
      </p>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 text-sm text-slate-700 leading-relaxed">
        <section className="space-y-1.5">
          <h2 className="text-base font-semibold text-navy-900">
            1. Verification Scope & Limitations
          </h2>
          <p>
            OfferTrust combines AI-assisted anomaly detection with trusted
            company and HR records. Automated analysis alone never constitutes a
            legal endorsement; official verification requires matching corporate
            domains and authorized HR records.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-semibold text-navy-900">
            2. Evidence-Backed Fraud Reporting
          </h2>
          <p>
            Users submitting fraud reports must provide truthful descriptions
            and authentic evidence. OfferTrust never publicly blacklists an
            employer or recruiter based solely on an unverified allegation.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-semibold text-navy-900">
            3. Appeals & Corrections
          </h2>
          <p>
            Any entity listed in the Suspicious Entity Registry has the right to
            submit a formal appeal with supporting documentation for review by
            platform compliance administrators.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-semibold text-navy-900">
            4. Simulated Demonstration Data Notice
          </h2>
          <p>
            Demo companies, accounts, and sample offer records included for
            hackathon evaluation are clearly marked as simulated and do not
            represent real-world employment offers or corporate endorsements.
          </p>
        </section>
      </div>
    </div>
  );
}
