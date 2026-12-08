# New Life Pharmacy — Environment Variables Reference

This document inventories every environment variable used by **Backend (`BN-new-life-pharmacy`)** and **Frontend (`FN-new-life-pharmacy`)**.

> **Security Rule:** Never store real secrets in Git, screenshots, issue trackers, or chat logs. Use `.env.example` templates only as documentation.

---

## 1. Backend Variables (`BN-new-life-pharmacy`)

Loaded from `.env.${NODE_ENV}` (`src/config.js`).

| Variable | Required in Prod | Default | Sensitivity | Purpose & Production Guidance |
|---|:---:|---|---|---|
| `NODE_ENV` | **Yes** | `development` | Public | Set to `production` on VPS. Enables strict config checks, production Morgan logs, and hardened error responses. |
| `PORT` | No | `3000` | Public | Local loopback port proxied by Nginx (`127.0.0.1:3000`). |
| `APP_NAME` | No | `Newlife Pharmacy` | Public | Display name used in emails and API metadata. |
| `CORS_ORIGINS` | **Yes** | `http://localhost:5173,http://localhost:3001` | Public | Comma-separated exact frontend origins (e.g. `https://app.example.com`). Startup **fails fast** in production if missing. Also used to validate WhatsApp Embedded Signup `redirectUri`. |
| `DB_URI` | **Yes** | local `127.0.0.1` | **Secret** | MongoDB Atlas / Replica Set connection string. Replica set is **mandatory** for ACID transactions. |
| `DB_MAX_POOL_SIZE` | No | `20` | Public | Mongoose connection pool size per process. |
| `CUSTOM_DNS_SERVERS` | No | *(unset)* | Public | Optional comma-separated DNS servers (e.g. `8.8.8.8,1.1.1.1`) applied only if explicitly set (useful only if host DNS breaks MongoDB SRV lookup). |
| `SESSION_SECRET` | **Yes** | *(none in prod)* | **Secret** | HMAC key for session token hashing. Startup **fails fast** if missing or `< 32` characters in production. Generate with `openssl rand -base64 48`. |
| `SESSION_TTL_MINUTES` | No | `480` | Public | Absolute session lifetime in minutes (8 hours default). |
| `SESSION_IDLE_TIMEOUT_MINUTES` | No | `0` | Public | Inactivity revocation window in minutes (`0` = disabled; consider `60`–`120` for shared POS counters). |
| `OTP_EXPIRES_IN` | No | `300` | Public | Login/MFA OTP validity in seconds (5 minutes). |
| `OTP_MAX_ATTEMPTS` | No | `5` | Public | Max OTP guesses before invalidation. |
| `OTP_MAX_RESENDS` | No | `3` | Public | Max OTP resend requests per challenge. |
| `OTP_RESEND_COOLDOWN` | No | `60` | Public | Cooldown in seconds between OTP resends. |
| `MAX_LOGIN_ATTEMPTS` | No | `5` | Public | Consecutive failed password attempts before account lock. |
| `LOGIN_LOCK_MINUTES` | No | `15` | Public | Account lock duration in minutes after brute-force threshold. |
| `DEFAULT_MFA_ENABLED` | No | `false` | Public | Default email-OTP MFA setting for newly created users. |
| `RATE_LIMIT_ENABLED` | No | `true` (`false` in `test`) | Public | Must stay `true` in production. |
| `SMTP_HOST` | **Yes*** | *(unset)* | Config | SMTP server hostname for OTP, password reset, and alerts (*required for email delivery/MFA). |
| `SMTP_PORT` | No | `587` | Config | SMTP port (`587` STARTTLS or `465` TLS). |
| `SMTP_SECURE` | No | `false` | Config | `true` for port `465`, `false` for `587`. |
| `SMTP_USER` | **Yes*** | *(unset)* | Config | SMTP authentication username. |
| `SMTP_PASSWORD` | **Yes*** | *(unset)* | **Secret** | SMTP authentication password / app password. |
| `MAIL_FROM` | No | `${APP_NAME} <no-reply@localhost>` | Public | Verified sender address (SPF/DKIM aligned with your domain). |
| `BUSINESS_TIMEZONE` | No | `Africa/Cairo` | Public | Default IANA timezone for daily closings, shifts, and forecasting. |
| `WEEK_START_DAY` | No | `6` | Public | ISO day of week start (`6` = Saturday for Egypt). |
| `BUSINESS_NAME` | No | `APP_NAME` | Public | Fallback branding name when tenant profile is unset. |
| `BUSINESS_LOGO_PATH` | No | *(unset)* | Public | Optional fallback logo path for PDFs. |
| `CURRENCY` | No | `EGP` | Public | Default currency code (all money stored in integer minor units). |
| `DEFAULT_LANGUAGE` | No | `ar` | Public | Default UI/API locale (`ar` or `en`). |
| `DEFAULT_THEME` | No | `system` | Public | Default UI theme (`system`, `light`, `dark`). |
| `SUBSCRIPTION_GRACE_DAYS` | No | `7` | Public | Grace period days after subscription expiry before read-only mode. |
| `UPLOAD_DIR` | **Yes** | `./storage` | Config | Persistent absolute path outside deploy folder (e.g. `/var/lib/newlife-pharmacy/storage`). |
| `MAX_UPLOAD_MB` | No | `10` | Public | Maximum file upload size in MB (legacy alias: `MAX_RECEIPT_MB`). Keep aligned with Nginx `client_max_body_size`. |
| `PRESCRIPTION_IMAGE_RETENTION_DAYS` | No | `30` | Public | Automatic purge window (days) for stored prescription images and sensitive OCR artifacts. |
| `OCR_PROVIDER` | No | `gemini` | Public | AI provider (`gemini` or `mock` in dev/test). |
| `GEMINI_API_KEY` | **Yes*** | *(unset)* | **Secret** | Google Gemini API key (*required for AI purchase invoice OCR & AI prescription scanner). |
| `GEMINI_MODEL` | No | `gemini-3.8-flash` | Public | Primary Gemini model ID (set to a verified live Gemini Flash model ID such as `gemini-2.5-flash` in production). |
| `GEMINI_FALLBACK_MODEL` | No | *(unset)* | Public | Optional secondary Gemini model used if primary encounters quota/model errors. |
| `EXTERNAL_BARCODE_PROVIDER` | No | `none` | Public | Optional external barcode lookup adapter (`none` recommended unless contracted). |
| `EXTERNAL_BARCODE_API_URL` | No | *(unset)* | Config | URL template for external barcode provider (if enabled). |
| `EXTERNAL_BARCODE_API_KEY` | No | *(unset)* | **Secret** | API key for external barcode provider (if enabled). |
| `WHATSAPP_PROVIDER` | No | `meta` | Public | `meta` for production Meta WhatsApp Cloud API. |
| `WHATSAPP_API_VERSION` | No | `v21.0` | Public | Meta Graph API version (`v21.0` or newer supported version). |
| `WHATSAPP_APP_ID` | **Yes*** | `""` | Public | Meta App ID (*required for multi-tenant WhatsApp Embedded Signup). |
| `WHATSAPP_APP_SECRET` | **Yes*** | `""` | **Secret** | Meta App Secret (*required for OAuth code exchange and webhook HMAC-SHA256 verification). |
| `WHATSAPP_EMBEDDED_SIGNUP_CONFIG_ID` | **Yes*** | `""` | Public | Meta Embedded Signup Configuration ID (*required for pharmacy WhatsApp onboarding). |
| `WHATSAPP_WEBHOOK_VERIFY_TOKEN` | **Yes*** | `""` | **Secret** | Random token verified during Meta webhook handshake (`GET /whatsapp/webhook`). |
| `WHATSAPP_ENCRYPTION_KEY` | **Yes*** | `""` | **Secret** | AES-256-GCM encryption key (`>= 32` chars) used to encrypt per-tenant WhatsApp access tokens at rest. |
| `WHATSAPP_API_TOKEN` | No | *(unset)* | **Secret** | Optional platform-level WhatsApp token (never used for tenant-specific messaging). |
| `WHATSAPP_PHONE_NUMBER_ID` | No | *(unset)* | Config | Optional platform-level WhatsApp Phone Number ID. |
| `SCHEDULER_ENABLED` | No | `true` (`false` in `test`) | Public | Enables hourly/daily background jobs (expiry alerts, forecast updates, subscription checks, 30-day prescription purge). Enable on **1 instance only** when clustering. |
| `SUPER_ADMIN_NAME` | Seed only | `Platform Super Admin` | Public | Name used by `seed:superadmin:prod` (alias `ADMIN_NAME`). |
| `SUPER_ADMIN_EMAIL` | Seed only | *(unset)* | Config | Email used by `seed:superadmin:prod` (alias `ADMIN_EMAIL`). |
| `SUPER_ADMIN_PASSWORD` | Seed only | *(unset)* | **Secret** | Initial password for `seed:superadmin:prod` (alias `ADMIN_PASSWORD`). |

---

## 2. Frontend Variables (`FN-new-life-pharmacy`)

Loaded by Next.js from `.env.production` (production) or `.env.local` (development).

| Variable | Required in Prod | Default | Sensitivity | Purpose & Production Guidance |
|---|:---:|---|---|---|
| `NODE_ENV` | **Yes** | `production` | Public | Standard Node/Next.js runtime mode. |
| `NEXT_PUBLIC_API_URL` | **Yes** | `http://localhost:3000` | Public | Public HTTPS base URL of backend API (e.g. `https://api.example.com`, no trailing slash). **Must be set before `npm run build`** because Next.js inlines `NEXT_PUBLIC_*` at build time. |
| `NEXTAUTH_URL` | **Yes** | *(none)* | Public | Exact public HTTPS origin of the frontend app (e.g. `https://app.example.com`). |
| `NEXTAUTH_SECRET` | **Yes** | *(none)* | **Secret** | Signs & encrypts NextAuth JWT session cookies. Generate with `openssl rand -base64 32`. **CRITICAL:** Must be freshly rotated before production launch because historical `.env.production`/`.env.development` files were tracked in Git. |

---

## 3. Environment Separation Rules

- **Development (`.env.development` / `.env.local`)**: Local MongoDB replica set (`newlife_pharmacy`), `http://localhost:3000` and `http://localhost:3001`, mock/sandbox SMTP and Gemini keys.
- **Test (`.env.test`)**: Isolated database (`newlife_pharmacy_test`), `UPLOAD_DIR=./storage-test`, `RATE_LIMIT_ENABLED=false`, `SCHEDULER_ENABLED=false`.
- **Production (`.env.production`)**: Managed exclusively on the VPS with `chmod 600`, backed by production MongoDB Atlas, strict HTTPS `CORS_ORIGINS`, dedicated production API keys, and freshly generated high-entropy secrets.
