import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileCheck2,
  FileText,
  Loader2,
  ShieldCheck,
  UploadCloud,
  UserCheck,
} from 'lucide-react';
import { DashboardShell } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import {
  extractOfferPdfContent,
  type PdfExtractionResult,
} from '../lib/pdfExtractor';

export function VerifyOfferPage({
  currentPath,
  navigate,
}: {
  currentPath: string;
  navigate: (path: string) => void;
}) {
  const { user, token, demoLogin } = useAuth();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [extraction, setExtraction] = useState<PdfExtractionResult | null>(
    null
  );
  const [extracting, setExtracting] = useState(false);
  const [stageText, setStageText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [signingInDemo, setSigningInDemo] = useState(false);
  const [isOfficialRecord, setIsOfficialRecord] = useState(false);
  const [error, setError] = useState('');

  const isHrOrCompany =
    user?.role === 'HR' ||
    user?.role === 'COMPANY_ADMIN' ||
    user?.role === 'PLATFORM_ADMIN';

  const currentStep = submitting
    ? 3
    : extraction
    ? 2
    : selectedFile
    ? 2
    : 1;

  const handleFileSelected = async (file: File) => {
    setError('');
    if (
      file.type !== 'application/pdf' &&
      !file.name.toLowerCase().endsWith('.pdf')
    ) {
      setError('Please upload a valid PDF (.pdf) file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('PDF file exceeds the 10 MB maximum size limit.');
      return;
    }

    setSelectedFile(file);
    setExtraction(null);
    setExtracting(true);
    setStageText('Initializing PDF.js parser...');

    try {
      const result = await extractOfferPdfContent(file, setStageText);
      setExtraction(result);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not parse PDF in browser; server analysis can still inspect the uploaded file.'
      );
    } finally {
      setExtracting(false);
      setStageText('');
    }
  };

  const loadSamplePdfIntoUploader = async (
    kind: 'verified' | 'suspicious' | 'duplicate'
  ) => {
    setError('');
    try {
      const res = await fetch(`/api/demo/sample-pdf/${kind}`);
      if (!res.ok) throw new Error('Failed to fetch sample PDF');
      const blob = await res.blob();
      const fileName =
        kind === 'verified'
          ? 'Sample_Vanguard_Verified_Offer.pdf'
          : kind === 'duplicate'
          ? 'Sample_Kestrel_Duplicate_Offer.pdf'
          : 'Sample_Suspicious_Impersonation_Offer.pdf';
      const file = new File([blob], fileName, { type: 'application/pdf' });
      await handleFileSelected(file);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load sample');
    }
  };

  const handleQuickDemoSignIn = async () => {
    setError('');
    setSigningInDemo(true);
    try {
      await demoLogin('candidate@offertrust.demo');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Demo sign-in failed');
    } finally {
      setSigningInDemo(false);
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !token) {
      navigate('/login');
      return;
    }
    if (!selectedFile) {
      setError('Please select a PDF offer letter first.');
      return;
    }

    setError('');
    setSubmitting(true);
    setStageText(
      'Computing SHA-256 hash, AI forensic inspection, and matching trusted registry...'
    );

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('extractedText', extraction?.text || '');
      formData.append('extractionMethod', extraction?.method || 'PDF_JS');
      formData.append(
        'isOfficialRecord',
        String(isHrOrCompany && isOfficialRecord)
      );

      const response = await apiRequest<{
        offer: { id: number };
      }>('/api/offers/verify', {
        method: 'POST',
        token,
        body: formData,
        isFormData: true,
      });

      navigate(`/offers/${response.offer.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setSubmitting(false);
      setStageText('');
    }
  };

  const content = (
    <div className="space-y-6">
      {/* 3-Step Guided Stepper */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            step: 1,
            title: '01. Select or Load PDF',
            desc: 'Drop your offer letter or load a sample PDF',
          },
          {
            step: 2,
            title: '02. Text & OCR Extraction',
            desc: 'PDF.js & Tesseract.js inspect document content',
          },
          {
            step: 3,
            title: '03. Forensic & Registry Check',
            desc: 'SHA-256 hash, AI scan & official company match',
          },
        ].map((item) => {
          const completed = currentStep > item.step || (item.step === 2 && Boolean(extraction));
          const active = currentStep === item.step;
          return (
            <div
              key={item.step}
              className={`p-3 rounded-lg border ${
                completed
                  ? 'border-teal-200 bg-teal-50/50'
                  : active
                  ? 'border-navy-900 bg-slate-50'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-navy-900">
                  {item.title}
                </span>
                {completed && (
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                )}
              </div>
              <div className="text-xs text-slate-600 mt-1">{item.desc}</div>
            </div>
          );
        })}
      </div>

      {!user && (
        <div className="bg-navy-900 text-white rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold">
              Sign in required to save and inspect your verification report
            </div>
            <div className="text-xs text-slate-300 mt-0.5">
              Preview PDF extraction below, or sign in with 1 click as our
              simulated demo candidate right here without losing your file.
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              disabled={signingInDemo}
              onClick={handleQuickDemoSignIn}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>
                {signingInDemo
                  ? 'Signing in...'
                  : '1-Click Demo Candidate Sign-In'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="px-4 py-2 rounded-lg border border-slate-600 hover:border-slate-400 text-slate-100 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              Account Login
            </button>
          </div>
        </div>
      )}

      {/* Sample PDF quick loader for hackathon evaluation */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-navy-900">
            Simulated Hackathon Test Documents
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Load a real generated PDF directly into the verification pipeline or
            download it to inspect locally.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => loadSamplePdfIntoUploader('verified')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 hover:bg-slate-50 text-navy-900 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-teal-700" />
            <span>Load Verified Offer PDF</span>
          </button>
          <button
            type="button"
            onClick={() => loadSamplePdfIntoUploader('suspicious')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 hover:bg-slate-50 text-navy-900 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-red-600" />
            <span>Load Scam Offer PDF</span>
          </button>
          <button
            type="button"
            onClick={() => loadSamplePdfIntoUploader('duplicate')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 hover:bg-slate-50 text-navy-900 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-amber-600" />
            <span>Load Duplicate Offer PDF</span>
          </button>
          <a
            href="/api/demo/sample-pdf/suspicious"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-navy-900"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Sample</span>
          </a>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upload Form */}
        <form
          onSubmit={handleVerifySubmit}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <label className="block border-2 border-dashed border-slate-300 hover:border-teal-600 rounded-xl p-8 text-center cursor-pointer transition-colors bg-slate-50">
            <input
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileSelected(file);
              }}
            />
            <UploadCloud className="w-10 h-10 text-teal-700 mx-auto mb-3" />
            <div className="text-sm font-semibold text-navy-900">
              {selectedFile
                ? selectedFile.name
                : 'Select or drop an offer letter PDF (max 10 MB)'}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {selectedFile
                ? `${(selectedFile.size / 1024).toFixed(1)} KB · Ready for forensic check`
                : 'Supports digital PDFs (PDF.js) and scanned PDFs (Tesseract.js OCR)'}
            </div>
          </label>

          {/* What gets checked */}
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
            <div className="text-xs font-semibold text-navy-900">
              5-Layer Verification Pipeline Applied Automatically
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-600">
              <div>1. %PDF header & 10 MB security validation</div>
              <div>2. SHA-256 cryptographic duplicate detection</div>
              <div>3. Corporate domain & CIN registry lookup</div>
              <div>4. Official HR-issued offer cross-check</div>
              <div>5. Gemini AI scam, deposit & CTC anomaly scan</div>
              <div>6. Signatory & contact metadata extraction</div>
            </div>
          </div>

          {isHrOrCompany && (
            <label className="flex items-start gap-3 p-4 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={isOfficialRecord}
                onChange={(e) => setIsOfficialRecord(e.target.checked)}
                className="mt-1 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
              />
              <div>
                <div className="text-sm font-semibold text-navy-900">
                  Register as Official Company-Issued Offer Record
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  Authorized HR / Company Admins can store official offers so
                  candidate uploads corroborate directly against trusted
                  issuance records.
                </div>
              </div>
            </label>
          )}

          {(extracting || submitting) && (
            <div className="flex items-center gap-2.5 p-3.5 rounded-lg bg-teal-50 border border-teal-200 text-sm text-teal-800">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>{stageText}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
              <span>
                Files are hashed with SHA-256 and never exposed to unauthorized
                users.
              </span>
            </div>
            <button
              type="submit"
              disabled={!selectedFile || extracting || submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileCheck2 className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Verifying...'
                  : user
                  ? 'Run Verification'
                  : 'Sign In to Verify'}
              </span>
            </button>
          </div>
        </form>

        {/* Preview & OCR Extraction Panel */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-semibold text-navy-900">
              Document Extraction Preview
            </h3>
            {extraction && (
              <span className="text-xs font-mono text-teal-700">
                {extraction.method} · {extraction.pageCount} page(s)
              </span>
            )}
          </div>

          {extraction?.previewDataUrl ? (
            <div className="border border-slate-200 rounded-lg overflow-hidden bg-slate-100 max-h-[280px] flex items-center justify-center">
              <img
                src={extraction.previewDataUrl}
                alt="First page preview of uploaded offer letter"
                className="max-h-[280px] w-auto object-contain"
              />
            </div>
          ) : (
            <div className="h-44 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center text-xs text-slate-500 text-center px-4">
              Page 1 PDF preview will appear here automatically once a file or
              sample document is selected.
            </div>
          )}

          <div>
            <div className="text-xs font-semibold text-slate-700 mb-1.5">
              Extracted Text / OCR Buffer
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-700 h-36 overflow-y-auto whitespace-pre-wrap">
              {extraction?.text
                ? extraction.text
                : 'No text extracted yet. PDF.js reads embedded text; Tesseract.js OCR activates automatically for scanned PDFs.'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (user) {
    return (
      <DashboardShell
        currentPath={currentPath}
        navigate={navigate}
        title="Verify Offer Letter"
        subtitle="Extract text via PDF.js & Tesseract OCR, compute SHA-256 fingerprint, inspect AI anomalies, and corroborate against verified company records."
      >
        {content}
      </DashboardShell>
    );
  }

  return (
    <div className="max-w-[1140px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-navy-900 font-display">
          Verify Offer Letter
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Upload a PDF offer letter for forensic anomaly inspection, SHA-256
          duplicate checks, and trusted employer matching.
        </p>
      </div>
      {content}
    </div>
  );
}
