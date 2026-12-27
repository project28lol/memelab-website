# MemeLab Website & APK Release Platform

Official website and private release-management system for **MemeLab** on Android.

Built on a **free-tier-first** architecture:
- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4
- **Hosting**: Cloudflare Pages
- **Backend / API**: Cloudflare Pages Functions (shared Web Standard router in `worker/`)
- **Database (metadata only)**: Cloudflare D1 (SQLite)
- **APK Storage (private binaries)**: Cloudflare R2 bucket
- **Authentication**: Firebase Authentication (Google Sign-In, verified on backend via public JWKS — no Blaze billing or service account keys required)

## Quick Start (Local Development)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your Firebase Web App config (`VITE_FIREBASE_*`) and local backend settings (`OWNER_EMAIL`, `FIREBASE_PROJECT_ID`).
3. Start the local server (includes Vite + local SQLite D1 adapter + local disk R2 adapter):
   ```bash
   npm run dev
   ```
4. Open:
   - Public site: `http://localhost:3000`
   - Private Owner Console: `http://localhost:3000/owner` (not linked publicly)

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start local development server on port 3000 |
| `npm run build` | Build production static bundle into `dist/` |
| `npm run preview` | Preview built frontend locally |
| `npm run typecheck` | Run TypeScript type checking |
| `npm run test` | Run frontend, backend, and security test suites |
| `npm run test:security` | Run security & authentication test suite |
| `npm run verify` | Run config check, typecheck, all tests, build, and bundle scan |
| `npm run db:migrate:local` | Apply D1 migrations locally via Wrangler |
| `npm run db:migrate:remote` | Apply D1 migrations to Cloudflare D1 |
| `npm run deploy` | Build and deploy to Cloudflare Pages |

## Documentation

- [`DEPLOYMENT.md`](./DEPLOYMENT.md) — Step-by-step beginner guide (Steps 1–12)
- [`SECURITY.md`](./SECURITY.md) — Authentication, R2 privacy, D1 invariants, and headers
- [`TROUBLESHOOTING.md`](./TROUBLESHOOTING.md) — Common errors and fixes
- [`LICENSE`](./LICENSE) — MIT License
