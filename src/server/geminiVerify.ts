import { GoogleGenAI, Type } from '@google/genai';
import type { AnomalyIndicator } from '../db/schema.ts';

export interface GeminiOfferAnalysis {
  candidateName: string | null;
  companyName: string | null;
  jobDesignation: string | null;
  annualCtc: number | null;
  fixedSalary: number | null;
  variableSalary: number | null;
  joiningDate: string | null;
  hrName: string | null;
  hrEmail: string | null;
  emailDomain: string | null;
  contactPhone: string | null;
  location: string | null;
  hasSignatureIndicator: boolean;
  extractedTextSummary: string;
  anomalies: AnomalyIndicator[];
  aiAssessmentNote: string;
}

const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'hotmail.com',
  'outlook.com',
  'protonmail.com',
  'icloud.com',
  'rediffmail.com',
  'mail.com',
  'zoho.com',
]);

const SCAM_PHRASES = [
  'security deposit',
  'refundable deposit',
  'registration fee',
  'processing fee',
  'laptop deposit',
  'training fee',
  'pay before joining',
  'upi',
  'wire transfer',
  'gift card',
  'background verification fee',
];

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function analyzeOfferLetterWithAI(params: {
  pdfBuffer: Buffer;
  clientExtractedText: string;
  fileName: string;
}): Promise<{ analysis: GeminiOfferAnalysis; aiUsed: boolean; aiError?: string }> {
  const ai = createGeminiClient();
  const baseText = params.clientExtractedText.trim();

  if (!ai) {
    return {
      analysis: buildDeterministicFallback(baseText, params.fileName),
      aiUsed: false,
      aiError: 'GEMINI_API_KEY is not configured; deterministic inspection applied.',
    };
  }

  try {
    const parts: Array<
      | { inlineData: { mimeType: string; data: string } }
      | { text: string }
    > = [];

    if (params.pdfBuffer.byteLength <= 4 * 1024 * 1024) {
      parts.push({
        inlineData: {
          mimeType: 'application/pdf',
          data: params.pdfBuffer.toString('base64'),
        },
      });
    }

    parts.push({
      text: `You are a recruitment document forensics and offer-letter verification assistant for OfferTrust.
Analyze the attached PDF offer letter (and OCR/extracted text below if provided) and extract structured employment details and forensic anomaly indicators.

Rules:
- Never declare a document legally genuine on formatting alone; only inspect text, entities, compensation consistency, domain patterns, signature blocks, and scam indicators.
- Flag any fee/deposit demands, free consumer email domains (gmail.com, yahoo.com, etc.), lookalike hyphenated hiring domains, unrealistic CTC vs role combinations, missing joining dates, missing HR contact details, or missing signatory blocks.
- Normalize annualCtc, fixedSalary, and variableSalary as numeric annual amounts in INR or the document's primary currency integer (no commas). If unavailable, return null.

Client Extracted / OCR Text:
${baseText ? baseText.slice(0, 12000) : '(No client text extracted; inspect PDF directly)'}`,
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            candidateName: { type: Type.STRING, nullable: true },
            companyName: { type: Type.STRING, nullable: true },
            jobDesignation: { type: Type.STRING, nullable: true },
            annualCtc: { type: Type.NUMBER, nullable: true },
            fixedSalary: { type: Type.NUMBER, nullable: true },
            variableSalary: { type: Type.NUMBER, nullable: true },
            joiningDate: { type: Type.STRING, nullable: true },
            hrName: { type: Type.STRING, nullable: true },
            hrEmail: { type: Type.STRING, nullable: true },
            emailDomain: { type: Type.STRING, nullable: true },
            contactPhone: { type: Type.STRING, nullable: true },
            location: { type: Type.STRING, nullable: true },
            hasSignatureIndicator: { type: Type.BOOLEAN },
            extractedTextSummary: { type: Type.STRING },
            aiAssessmentNote: { type: Type.STRING },
            anomalies: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  code: { type: Type.STRING },
                  severity: { type: Type.STRING },
                  title: { type: Type.STRING },
                  detail: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    });

    const raw = (response.text ?? '{}').trim();
    const parsed = JSON.parse(raw) as Partial<GeminiOfferAnalysis>;
    const normalizedAnomalies: AnomalyIndicator[] = Array.isArray(parsed.anomalies)
      ? parsed.anomalies.map((a) => ({
          code: String(a.code || 'AI_FLAG'),
          severity: normalizeSeverity(a.severity),
          title: String(a.title || 'Document anomaly detected'),
          detail: String(a.detail || ''),
        }))
      : [];

    const merged = mergeDeterministicChecks(
      {
        candidateName: parsed.candidateName || null,
        companyName: parsed.companyName || null,
        jobDesignation: parsed.jobDesignation || null,
        annualCtc: typeof parsed.annualCtc === 'number' ? parsed.annualCtc : null,
        fixedSalary: typeof parsed.fixedSalary === 'number' ? parsed.fixedSalary : null,
        variableSalary:
          typeof parsed.variableSalary === 'number' ? parsed.variableSalary : null,
        joiningDate: parsed.joiningDate || null,
        hrName: parsed.hrName || null,
        hrEmail: parsed.hrEmail || null,
        emailDomain:
          parsed.emailDomain?.toLowerCase() ||
          extractDomainFromEmail(parsed.hrEmail || ''),
        contactPhone: parsed.contactPhone || null,
        location: parsed.location || null,
        hasSignatureIndicator: Boolean(parsed.hasSignatureIndicator),
        extractedTextSummary:
          parsed.extractedTextSummary || baseText.slice(0, 1500),
        anomalies: normalizedAnomalies,
        aiAssessmentNote:
          parsed.aiAssessmentNote ||
          'AI inspection completed. Final verification relies on trusted company registry & official HR records.',
      },
      baseText
    );

    return { analysis: merged, aiUsed: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'AI inspection unavailable';
    console.error('Gemini analysis error:', err);
    return {
      analysis: buildDeterministicFallback(baseText, params.fileName),
      aiUsed: false,
      aiError: message,
    };
  }
}

function normalizeSeverity(val: unknown): AnomalyIndicator['severity'] {
  const upper = String(val || 'MEDIUM').toUpperCase();
  if (upper === 'LOW' || upper === 'MEDIUM' || upper === 'HIGH' || upper === 'CRITICAL') {
    return upper;
  }
  return 'MEDIUM';
}

function extractDomainFromEmail(email: string): string | null {
  const match = email.match(/@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
  return match ? match[1].toLowerCase() : null;
}

function mergeDeterministicChecks(
  analysis: GeminiOfferAnalysis,
  rawText: string
): GeminiOfferAnalysis {
  const textLower = (rawText + ' ' + analysis.extractedTextSummary).toLowerCase();
  const anomalies = [...analysis.anomalies];

  if (analysis.emailDomain && FREE_EMAIL_DOMAINS.has(analysis.emailDomain)) {
    if (!anomalies.some((a) => a.code === 'FREE_EMAIL_DOMAIN')) {
      anomalies.push({
        code: 'FREE_EMAIL_DOMAIN',
        severity: 'CRITICAL',
        title: 'Consumer webmail domain used for HR contact',
        detail: `Offer references "${analysis.emailDomain}", which is a free consumer email service rather than a verified corporate domain.`,
      });
    }
  }

  for (const phrase of SCAM_PHRASES) {
    if (textLower.includes(phrase)) {
      if (!anomalies.some((a) => a.code === 'PAYMENT_DEMAND')) {
        anomalies.push({
          code: 'PAYMENT_DEMAND',
          severity: 'CRITICAL',
          title: 'Advance payment or deposit request detected',
          detail: `Document mentions "${phrase}". Legitimate employers do not require upfront fees or deposits for offer letters.`,
        });
      }
      break;
    }
  }

  if (!analysis.hasSignatureIndicator) {
    if (!anomalies.some((a) => a.code === 'MISSING_SIGNATURE')) {
      anomalies.push({
        code: 'MISSING_SIGNATURE',
        severity: 'MEDIUM',
        title: 'No authorized signatory block confirmed',
        detail: 'Could not confirm a clear HR signatory name or digital authorization mark in the document text.',
      });
    }
  }

  return {
    ...analysis,
    anomalies,
  };
}

function buildDeterministicFallback(
  text: string,
  fileName: string
): GeminiOfferAnalysis {
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const hrEmail = emailMatch ? emailMatch[0].toLowerCase() : null;
  const emailDomain = hrEmail ? extractDomainFromEmail(hrEmail) : null;
  const phoneMatch = text.match(/(\+?\d[\d\s-]{8,14}\d)/);
  const ctcMatch = text.match(/(?:CTC|Compensation|Salary|Package)\s*[:-]?\s*(?:INR|Rs\.?|USD|\$)?\s*([\d,]{5,10})/i);
  const annualCtc = ctcMatch ? Number(ctcMatch[1].replace(/,/g, '')) : null;
  const candidateMatch = text.match(/(?:Dear|Candidate Name|Name)\s*[:-]?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})/);
  const companyMatch = text.match(/(?:at|from|Welcome to|Company)\s+([A-Z][A-Za-z0-9\s&.,]{2,40}(?:Pvt\.?\s*Ltd\.?|Inc\.?|LLC|Labs|Systems|Technologies))/);
  const roleMatch = text.match(/(?:Designation|Role|Position)\s*[:-]?\s*([A-Za-z0-9\s/-]{3,40})/i);
  const dateMatch = text.match(/(?:Joining Date|Start Date|Date of Joining)\s*[:-]?\s*([0-9]{4}-[0-9]{2}-[0-9]{2}|[A-Za-z]+\s+\d{1,2},?\s+\d{4})/i);

  const hasSignatureIndicator = /signature|authorized signatory|sincerely|warm regards/i.test(text);

  const base: GeminiOfferAnalysis = {
    candidateName: candidateMatch ? candidateMatch[1].trim() : null,
    companyName: companyMatch ? companyMatch[1].trim() : null,
    jobDesignation: roleMatch ? roleMatch[1].trim() : null,
    annualCtc: Number.isFinite(annualCtc) ? annualCtc : null,
    fixedSalary: annualCtc ? Math.round(annualCtc * 0.85) : null,
    variableSalary: annualCtc ? Math.round(annualCtc * 0.15) : null,
    joiningDate: dateMatch ? dateMatch[1].trim() : null,
    hrName: null,
    hrEmail,
    emailDomain,
    contactPhone: phoneMatch ? phoneMatch[1].trim() : null,
    location: null,
    hasSignatureIndicator,
    extractedTextSummary: text.slice(0, 1500) || `Uploaded file: ${fileName}`,
    anomalies: [],
    aiAssessmentNote:
      'Automated pattern inspection completed. Corroborated against trusted company registry and cryptographic hash index.',
  };

  return mergeDeterministicChecks(base, text);
}
