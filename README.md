# OfferTrust — Transparent & Verified Recruitment Offer Portal

OfferTrust is a full-stack recruitment verification platform built for **PromptWars 2026**. It connects Candidates, HR Professionals, Company Administrators, and Platform Compliance Administrators to prevent offer letter fraud, detect duplicate documents, verify corporate identities, enable consent-based salary transparency, and maintain an evidence-backed fraud reporting registry.

## Architecture & Technology Stack

- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4 + Recharts
- **Client PDF & OCR**: `pdfjs-dist` (PDF.js text & canvas rendering) + `tesseract.js` (OCR fallback for scanned PDFs)
- **Backend**: Node.js + Express.js (`server.ts`, `src/server/*`)
- **Database**: Cloud SQL PostgreSQL with **Drizzle ORM** (`src/db/schema.ts`, `src/db/index.ts`, `src/db/drizzle.config.ts`)
- **Authentication & RBAC**: JWT (`jsonwebtoken`) + `bcryptjs` password hashing + Firebase Google Sign-In (`firebase` / `firebase-admin`), keeping session tokens in React memory
- **AI Forensics**: Server-side `@google/genai` (`gemini-4-hydrogen`) structured extraction & anomaly inspection combined with deterministic registry and cryptographic SHA-256 checks

## Local Setup & Installation

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables** (see `.env.example`):
   - `GEMINI_API_KEY`: Gemini API key for server-side PDF anomaly inspection
   - `APP_URL`: Application base URL
   - `SQL_HOST`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`: PostgreSQL credentials
   - Optional `JWT_SECRET`: 32+ character signing key (auto-generated ephemerally in memory if omitted)

3. **Push PostgreSQL schema**:
   ```bash
   npx drizzle-kit push --config=src/db/drizzle.config.ts
   ```

4. **Start development server (port 3000)**:
   ```bash
   npm run dev
   ```

5. **Production build & start**:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

## Simulated Demo Accounts

All pre-seeded companies, offer letters, salary disclosures, and fraud alerts are clearly labeled as **Simulated** demonstration records.

- **Candidate**: `candidate@offertrust.demo` / `OfferTrust@2026`
- **HR Professional**: `hr@vanguardcloud.demo` / `OfferTrust@2026`
- **Company Administrator**: `company@vanguardcloud.demo` / `OfferTrust@2026`
- **Platform Administrator**: `admin@offertrust.demo` / `OfferTrust@2026`

## Core REST API Endpoints

- `GET /api/stats/overview` — Live database metrics for dashboards and landing page
- `POST /api/auth/register` — Role-based registration (`CANDIDATE`, `HR`, `COMPANY_ADMIN`)
- `POST /api/auth/login` & `POST /api/auth/demo-login` — JWT authentication
- `GET /api/auth/me` & `PUT /api/profile` — Profile management
- `POST /api/offers/verify` — PDF upload (10MB limit, `%PDF-` signature validation), SHA-256 hash check, AI forensic extraction, and trusted registry matching
- `GET /api/offers`, `GET /api/offers/:id`, `PATCH /api/offers/:id/status`, `DELETE /api/offers/:id` — RBAC-protected offer reports & manual review
- `GET /api/companies`, `POST /api/companies`, `PATCH /api/companies/:id/status` — Corporate domain & CIN verification
- `GET /api/salaries`, `GET /api/salaries/mine`, `POST /api/salaries`, `PATCH /api/salaries/:id/consent` — Consent-based anonymous salary benchmarks
- `GET /api/suspicious-entities`, `GET /api/fraud-reports`, `POST /api/fraud-reports`, `PATCH /api/fraud-reports/:id/status` — Evidence-backed fraud investigation
- `GET /api/appeals`, `POST /api/appeals`, `PATCH /api/appeals/:id/status` — Appeals & registry corrections
- `GET /api/admin/users`, `GET /api/admin/duplicates`, `GET /api/admin/audit-logs` — Platform administration & immutable audit trail

## Deployment Notes (Vercel + Render / Cloud Run)

- **Backend (Render / Cloud Run)**: Deploy the root Node/Express server (`npm run build && NODE_ENV=production node server.ts` or `npx tsx server.ts`), configure `GEMINI_API_KEY`, `JWT_SECRET`, and PostgreSQL `SQL_*` variables in Render Environment settings.
- **Frontend (Vercel)**: Set Root Directory to `/`, Build Command to `npm run build`, Output Directory to `dist`, and configure `/api/*` rewrites in `vercel.json` pointing to your Render backend URL if hosting frontend and backend separately.
