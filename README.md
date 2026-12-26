# UmiyaVoice.ai — Unified Cognitive Workspace

A full-stack Next.js (App Router) + TypeScript + Tailwind CSS personal AI agent application.

## Quick Start

1. **Install dependencies** (requires internet access):
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Edit `.env` in the project root and fill in your API keys (e.g., `GEMINI_API_KEY`, `AUTH_SECRET`, `ENCRYPTION_KEY`, and any integration tokens).
   - Leave optional integration keys blank to run immediately in **Simulation Mode**.
   - Generate strong secrets with:
     ```bash
     node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
     ```

3. **Run the development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

   Demo account: `demo@omnisync.ai` / `DemoPass123!` (or click **Fill Demo Credentials** on `/login`).

## Security Architecture

- **Session Security**: HMAC-SHA256 signed `HttpOnly`, `SameSite=Lax` cookies verified with `crypto.timingSafeEqual`.
- **Password Hashing**: `crypto.scrypt` with 16-byte random salts.
- **At-Rest Token Encryption**: AES-256-GCM authenticated encryption (`src/lib/crypto.ts`).
- **HTTP Security Headers**: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`.
- **CSRF & Rate Limiting**: Origin/Host verification and sliding-window per-IP/user rate limiting on auth and AI endpoints.
- **Input Validation**: Strict `zod` schemas on all API routes.
