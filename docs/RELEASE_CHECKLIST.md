# New Life Pharmacy — Production Release Checklist

Execute this checklist in order for the first production launch and every subsequent production release.

---

## Phase 1 — Code, Quality & Automated Verification (Pre-Deploy)

- [ ] Working tree clean on target release commit in both `BN-new-life-pharmacy` and `FN-new-life-pharmacy`.
- [ ] Historical `.env.production` and `.env.development` untracked from Git in `FN-new-life-pharmacy` (`git rm --cached`) and `NEXTAUTH_SECRET` rotated.
- [ ] Backend pure unit suite passes 100% (`NODE_ENV=test node --test ...`).
- [ ] Backend live-DB integration tests (`tests/barcode.integration.test.js`, `tests/pharmacy.integration.test.js`) executed and passed against a staging MongoDB replica set (`replicaSet=rs0`).
- [ ] Frontend verification passes with 0 errors and 0 warnings:
  - `npm run check:i18n`
  - `npm run lint`
  - `npm run typecheck`
  - `npm test`
  - `NODE_ENV=production npm run build`

---

## Phase 2 — Infrastructure & Environment Readiness

- [ ] Ubuntu LTS VPS updated, non-root `deploy` user configured, SSH key-only login verified, UFW active (ports 22/80/443 only).
- [ ] Node.js `>= 20.x` and PM2 installed; `pm2 startup systemd` configured.
- [ ] Persistent storage `/var/lib/newlife-pharmacy/storage` created outside deploy path with `chmod 750` owned by `deploy:deploy`.
- [ ] MongoDB Atlas cluster provisioned (Replica Set enabled), VPS static IP allowlisted, automated daily backups enabled, and 1 test restore verified.
- [ ] Production `.env.production` created (`chmod 600`) for both backend and frontend with freshly generated secrets (`SESSION_SECRET`, `NEXTAUTH_SECRET`, `WHATSAPP_ENCRYPTION_KEY`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`).
- [ ] Production `CORS_ORIGINS` set strictly to `https://app.<domain>` (no localhost).
- [ ] `GEMINI_MODEL` verified against an active Google Gemini model ID (e.g. `gemini-2.5-flash`) with working `GEMINI_API_KEY`.
- [ ] SMTP credentials verified (SPF/DKIM/DMARC configured for `MAIL_FROM` domain).
- [ ] Nginx reverse proxy configured with SSE buffering disabled (`/notifications/stream`), `client_max_body_size 15M`, and valid Let's Encrypt HTTPS certificates (`certbot renew --dry-run` succeeds).
- [ ] Meta App Dashboard configured for production domain (`https://app.<domain>`) and webhook URL (`https://api.<domain>/whatsapp/webhook`) with live `WHATSAPP_EMBEDDED_SIGNUP_CONFIG_ID`.

---

## Phase 3 — Bootstrap & Smoke Testing (Live Staging / Production)

- [ ] `npm run seed:superadmin:prod` executed; Super Admin signed in and default password rotated.
- [ ] `GET https://api.<domain>/health` and `GET https://api.<domain>/health/ready` both return HTTP `200` (`database: "connected"`).
- [ ] Super Admin creates subscription plans, configures public contact details, and verifies `/signin` displays expected public channels and services.
- [ ] Smoke test critical pharmacy workflows with a test tenant account (then deactivate/clean up test tenant):
  1. Sign in (Arabic RTL & English LTR; Light & Dark mode; Mobile 375px & Desktop 1440px).
  2. Open Cash Shift → Add Medicine/Batch → Execute POS Sale (cash + discount approval) → Print Receipt PDF.
  3. Process Partial Return & Inspection → Verify inventory restock & P&L COGS.
  4. Create & Approve Purchase Invoice (with bonus qty) → Verify Supplier Ledger & Stock Batches.
  5. Create, Dispatch & Receive Branch Transfer → Print Transfer Voucher.
  6. Close Shift & Create Daily Closing → Export Daily Closing PDF.
  7. Upload Support Ticket Attachment & Download Private File → Verify `200 OK` and `nosniff`.
  8. Test WhatsApp Embedded Signup button opens Meta popup cleanly and webhook challenge passes.
- [ ] Verify PM2 logs (`/var/log/newlife-pharmacy/`) show zero unhandled rejections, zero 500 errors, and scheduler started cleanly on 1 instance.

---

## Phase 4 — Post-Launch Monitoring (First 24–72 Hours)

- [ ] Monitor `pm2 monit` / memory usage and `/var/log/newlife-pharmacy/api-error.log` & `web-error.log`.
- [ ] Confirm first automated nightly MongoDB + storage backup completes and passes `gzip -t`.
- [ ] Confirm hourly/daily scheduler runs execute without duplicate notifications or lock errors.
- [ ] Confirm disk usage (`df -h`) and logrotate are working cleanly.
