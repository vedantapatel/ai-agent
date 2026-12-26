# Project Dependencies

| Package | Version | Purpose | Feature Using It | Required / Optional |
| :--- | :--- | :--- | :--- | :--- |
| `@google/genai` | `^1.x` | Official Google Gemini SDK | Gemini AI Employee & Campaign Assistant | Required |
| `@supabase/supabase-js` | `^2.x` | Supabase PostgreSQL & Auth client | Persistent Settings, Consents, Campaigns, Audit Logs | Required |
| `@supabase/ssr` | `^0.x` | Supabase Server-Side Rendering helpers | Next.js App Router Supabase integration | Required |
| `papaparse` | `^5.x` | CSV parsing | Contact Import (CSV) | Required |
| `exceljs` | `^4.x` | XLSX spreadsheet parsing | Contact Import (XLSX) | Required |
| `pdfjs-dist` | `^5.x` | PDF text extraction & scanned PDF detection | Contact Import (PDF) | Required |
| `libphonenumber-js` | `^1.x` | E.164 phone normalization & validation | Contact Import & WhatsApp Compliance | Required |
| `zod` | `^3.24.1` | Runtime schema validation | API routes, Webhook & Importer validation | Required |
| `date-fns` | `^4.x` | Date formatting & window calculations | Campaign Scheduling & 24h Window | Required |
| `date-fns-tz` | `^3.x` | Timezone-aware scheduling (`Asia/Kolkata`) | Smart Campaign Manager | Required |
| `googleapis` | — | Google Sheets OAuth read-only import | Optional Google Sheets Import | Optional |
