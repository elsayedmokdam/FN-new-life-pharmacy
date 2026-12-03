# FN-new-life-pharmacy — Newlife Pharmacy Frontend

Multi-tenant cloud pharmacy management web application built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, **NextAuth v4**, **Redux Toolkit**, **React Hook Form + Zod v4**, and **shadcn/ui**, aligned with the New Life Group reference architecture and integrated directly against `BN-new-life-pharmacy`.

## Key Architecture Highlights
- **Zero-Token-In-Browser Auth**: NextAuth v4 (`src/lib/nextAuth.config.ts`) stores the opaque backend session token strictly inside an encrypted `httpOnly` cookie; supports both direct sign-in (`mfaEnabled: false`) and 2FA OTP (`mfaEnabled: true`).
- **Role-Isolated Route Guard**: `src/proxy.ts` enforces authentication and portal separation (`/admin/*` for `super_admin`, `/owner/*` for `owner`, `/staff/*` for `staff`).
- **4-Layer Service Architecture**: `src/services/config.ts` → `src/services/utils/http.ts` (`HttpResult<T>`, automatic `Accept-Language: "0" | "1"`) → per-endpoint `src/services/<domain>/*.service.ts` + `<domain>.repo.ts` → `$SERVICE_REPOSITORY` → `"use server"` `src/services/actions/*.action.ts`.
- **Authenticated Binary Proxies**: `/api/files/[id]` (private invoices, receipts, cash vouchers) and `/api/reports/export` (PDF/Excel exports) stream directly from the server without exposing credentials.
- **Cash-Only & Staff Confidentiality**: Enforces BR-21 (cash-only across POS, returns, expenses, shifts, subscriptions) and hides costs/WAC/COGS/profits/expected cash from staff.

## Scripts
```bash
npm run dev         # Start Next.js dev server on http://localhost:3001
npm run build       # Production build (Turbopack + React Compiler)
npm run start       # Start production server on http://localhost:3001
npm run typecheck   # TypeScript strict check
npm run lint        # ESLint flat config
npm run check:i18n  # Verify AR/EN dictionary parity & key usage
```

## Environment Variables (`.env.development` / `.env.production`)
```env
NEXT_PUBLIC_API_URL=http://localhost:3000
NEXTAUTH_URL=http://localhost:3001
NEXTAUTH_SECRET=<32-byte-base64-secret>
```
