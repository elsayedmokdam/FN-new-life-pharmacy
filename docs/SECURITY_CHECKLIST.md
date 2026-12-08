# New Life Pharmacy — Production Security Checklist

This checklist reflects the security controls verified and hardened during the pre-production audit, plus mandatory operator actions before going live.

---

## 1. Critical Pre-Launch Operator Actions (MUST COMPLETE BEFORE LAUNCH)

- [ ] **Remove historical `.env.*` files from Git tracking & rotate `NEXTAUTH_SECRET`**
  - During the audit, `FN-new-life-pharmacy/.env.production` and `.env.development` (containing a development/staging `NEXTAUTH_SECRET`) were found tracked in Git.
  - `.gitignore` has been updated to ignore `.env`, `.env.development`, and `.env.production` while keeping `!.env.example`.
  - Before going live, run in `FN-new-life-pharmacy`:
    ```bash
    git rm --cached .env.production .env.development
    git commit -m "chore: untrack environment files"
    ```
  - Generate a **brand-new** `NEXTAUTH_SECRET` (`openssl rand -base64 32`) on the production VPS and **never** reuse the historical value.
- [ ] **Generate fresh high-entropy backend secrets on the VPS**:
  - `SESSION_SECRET` (`>= 32` chars; enforced at startup by `assertConfig()`).
  - `WHATSAPP_ENCRYPTION_KEY` (`>= 32` chars; AES-256-GCM key for per-tenant WhatsApp tokens).
  - `WHATSAPP_WEBHOOK_VERIFY_TOKEN` (random 32-byte hex).
- [ ] **Set strict production `CORS_ORIGINS`**:
  - Remove all `localhost` / `127.0.0.1` entries; use only exact HTTPS frontend origin(s) (`https://app.example.com`).
- [ ] **Change default/initial Super Admin password** immediately after first production login and enable MFA.
- [ ] **Verify MongoDB Atlas Network Access**: restrict IP allowlist to the VPS static IPv4/IPv6 address (never `0.0.0.0/0` in production).

---

## 2. Verified Application Security Controls (Hardened in Audit)

### Authentication & Session Security
- [x] Passwords hashed with `bcrypt` (`src/common/security/hash.security.js`); login brute-force lockout (`MAX_LOGIN_ATTEMPTS` / `LOGIN_LOCK_MINUTES`) enforced.
- [x] Discount & delivery over-collection approver password verification fixed to positional `compare(plaintext, hash)` and enforces `lockedUntil` lockout check.
- [x] DB-backed bearer sessions hashed with HMAC (`SESSION_SECRET`) before storage; idle timeout and immediate session revocation supported.
- [x] Open redirect prevention hardened in `safeRedirect.ts` (blocks protocol-relative `//`, backslashes `\`, control characters, and cross-origin URLs).
- [x] Sign-in transition uses full navigation (`window.location.assign`) eliminating NextAuth session race conditions.

### Authorization & Multi-Tenant Isolation
- [x] `POST /catalog/import` restricted strictly to `SUPER_ADMIN` (prevents tenant poisoning of global catalog).
- [x] Medicine availability search scoped strictly to `{ $or: [{ scope: "global", ownerId: null }, { scope: "tenant", ownerId: user.ownerId }] }`.
- [x] Expiry alerts (`getExpiryAlerts`), forecasting (`listForecasts`, `getForecastSummary`), schedules (`schedule.service.js`), dashboard summary (`dashboard.service.js`), delivery person stats (`deliveryPerson.service.js`), supplier ledgers (`supplierLedger.service.js`), and payroll adjustments (`payroll.service.js`) enforce tenant & branch ownership boundaries.
- [x] Purchase returns & supplier credits enforce granular staff permissions (`canCreatePurchaseReturns`, `canApprovePurchaseReturns`, `canViewSupplierCredits`).
- [x] Branch comparison analytics enforce `subscriptionGuard({ feature: "multiBranchAnalytics" })`.
- [x] Medicine rank analytics and purchase unit costs (`unitCostMinor`, `purchasePriceMinor`) stripped for `STAFF` across expiry alerts, return inspections, and inventory responses.
- [x] Staff without `canEditMedicines` cannot overwrite existing tenant medicine master fields via catalog linking.
- [x] Source-branch assignment enforced on stock transfer dispatch so destination-only staff cannot deduct source-branch inventory.

### Injection, XSS & File Security
- [x] Global defense-in-depth middleware in `src/app.js` blocks MongoDB `$`-operator query keys (`$...` and `[$...]`) and null bytes with HTTP `400`.
- [x] Stored XSS eliminated in printable stock transfer voucher (`TransfersWorkbench.tsx` escapes all interpolated HTML fields via `escapeHtml()`).
- [x] Private file path resolution (`resolvePrivateFilePath`) enforces strict containment within `UPLOAD_DIR` (blocks `../` traversal).
- [x] Support ticket attachments (`support.service.js` + `file.module.js`) prevent Owners from downloading Super Admin `isInternal: true` attachments.
- [x] Public platform service image serving verifies `isPublished`, `isActive`, and `displayPlacements: OWNER_LOGIN_PAGE`.
- [x] Inline PDF downloads include `Content-Security-Policy: sandbox` and all Next.js proxy routes set `X-Content-Type-Options: nosniff` + 30s/60s `AbortController` timeouts.
- [x] Purchase invoice creation validates `invoiceFileId` belongs to the caller's tenant.

### Transport, Infrastructure & Privacy
- [x] `helmet()` enabled on Express API; `x-powered-by` disabled; `trust proxy` set to `1` for Nginx.
- [x] Public `/health/ready` strips internal server uptime disclosure.
- [x] Meta WhatsApp webhook enforces HMAC-SHA256 `X-Hub-Signature-256` against raw request bytes (`req.rawBody`).
- [x] Meta Graph API client wraps all outbound calls with 15s `AbortController` timeouts and never logs tokens or app secrets.
- [x] Prescription images & sensitive OCR payloads automatically purged after 30 days by the background scheduler (`PRESCRIPTION_IMAGE_RETENTION_DAYS`).
- [ ] **Operator check:** HTTPS with HSTS + OCSP stapling enabled via Certbot on both `app.*` and `api.*`.
- [ ] **Operator check:** UFW firewall allows only SSH (key-only), 80, and 443.
