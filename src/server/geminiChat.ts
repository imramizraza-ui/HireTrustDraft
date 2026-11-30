import { GoogleGenAI } from '@google/genai';

export type ChatModelMode = 'advisor' | 'fast';

export interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured in environment secrets.'
    );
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

export async function runOfferTrustChat(params: {
  message: string;
  history: ChatTurn[];
  mode: ChatModelMode;
  userRole?: string;
  currentPath?: string;
}): Promise<{ reply: string; modelUsed: string }> {
  const ai = createGeminiClient();
  const modelUsed =
    params.mode === 'fast' ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen';

  const systemInstruction = `You are the OfferTrust Recruitment Safety & Verification Assistant.
Your role is to help candidates, HR professionals, and company administrators use OfferTrust effectively and spot recruitment fraud.

Core platform rules you must reflect accurately:
1. Verification statuses:
   - VERIFIED: Matched against a verified company in OfferTrust, verified corporate email domain, AND corroborated by an official HR-issued record or authorized HR review.
   - SUSPICIOUS: Potential scam or tampering indicators detected (e.g., consumer email domains like gmail.com, advance laptop/registration deposits, domain mismatch, salary conflict with official HR record, or listed suspicious entity).
   - DUPLICATE: Identical SHA-256 PDF binary or matching candidate/company metadata submitted previously (common in recycled template scams).
   - PENDING_REVIEW: Employer is registered/pending or domain matches without an official HR issuance record yet.
   - UNVERIFIED: Issuing company is not in OfferTrust's verified registry and lacks trusted records.
2. OfferTrust NEVER declares an offer genuine solely from AI formatting analysis—trusted employer records and authorized human review are required.
3. Salary Transparency is strictly consent-based and anonymized; candidates can withdraw consent anytime.
4. Fraud Reporting never blacklists any company publicly based on unverified allegations; compliance review + evidence + appeals are mandatory.

Current user context:
- User Role: ${params.userRole || 'Guest Visitor'}
- Current Page: ${params.currentPath || '/'}

Keep answers practical, structured, concise, and easy to act on. Never invent fake company statuses or claim you verified a specific document unless referencing details explicitly shared by the user in chat.`;

  const sanitizedHistory = params.history.slice(-16).map((turn) => ({
    role: turn.role,
    parts: [{ text: turn.text }],
  }));

  const chat = ai.chats.create({
    model: modelUsed,
    history: sanitizedHistory,
    config: {
      systemInstruction,
    },
  });

  const response = await chat.sendMessage({
    message: params.message,
  });

  const reply = (response.text ?? '').trim();
  if (!reply) {
    throw new Error('The assistant returned an empty response.');
  }

  return { reply, modelUsed };
}
