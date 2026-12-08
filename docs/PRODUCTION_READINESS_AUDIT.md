# New Life Pharmacy — Final Full-Stack Production Readiness Audit

- **Audit Date:** 2026-12-07
- **Repositories Audited:**
  - Frontend: `FN-new-life-pharmacy` (Next.js 16.2.1 / React 19 / TypeScript 5 / Tailwind CSS v4 / NextAuth v4 / Vitest)
  - Backend: `BN-new-life-pharmacy` (Node.js >=20 ESM / Express 5.1 / Mongoose 8.9 / Zod 4.6 / `node --test`)
- **Final Release Status:** **`READY WITH DOCUMENTED LIMITATIONS`**

---

## 1. Executive Summary

A full-stack engineering audit was executed across authentication, multi-tenant isolation, RBAC & subscription entitlements, POS/sales/returns/delivery accounting, inventory/FIFO batches/transfers/forecasting, supplier ledger & payroll, file security, AI OCR & multi-tenant WhatsApp Cloud API resilience, responsive/RTL/dark-mode UI polish, and VPS deployment readiness.

All **confirmed Critical and High defects** found during the audit were fixed in place with backward-compatible contracts and verified through automated regression tests, linting, TypeScript checks, i18n validation, and a clean Next.js production build.

The release is classified **`READY WITH DOCUMENTED LIMITATIONS`** (rather than unconditionally ready) strictly because of three concrete pre-launch operator actions that cannot be performed safely inside an isolated development sandbox:
1. **Git-tracked `.env.production` / `.env.development` in `FN-new-life-pharmacy`**: `.gitignore` is now hardened, but the operator must run `git rm --cached .env.production .env.development` and **rotate `NEXTAUTH_SECRET`** before production deployment.
2. **Live MongoDB Replica Set Integration Tests**: The 2 live-database integration suites (`BN/tests/barcode.integration.test.js` and `BN/tests/pharmacy.integration.test.js`) require a live MongoDB replica set (`127.0.0.1:27017?replicaSet=rs0`) outside the sandbox and must be executed against staging before cutover.
3. **Production Provider & VPS Credentials**: Final live validation of production MongoDB Atlas IP allowlist, `GEMINI_MODEL` (recommend `gemini-2.5-flash`), SMTP SPF/DKIM, and Meta App Dashboard production `WHATSAPP_EMBEDDED_SIGNUP_CONFIG_ID` + webhook URL.

---

## 2. Confirmed Issues Found & Fixed

### 2.1 Critical & High — Backend Security & Multi-Tenant Isolation

| # | Severity | Area | Confirmed Finding | Fix Applied |
|---|---|---|---|---|
| B1 | **Critical** | Global Catalog (`catalog.controller.js`) | `POST /catalog/import` allowed `OWNER` accounts to import/mutate the global shared medicine catalog. | Restricted `POST /catalog/import` strictly to `RoleEnum.SUPER_ADMIN`. |
| B2 | **Critical** | Discount & Delivery Approval (`sale.service.js`, `delivery.service.js`) | `compare({ plaintext, hash })` was called with an object instead of positional `(plaintext, hash)`, causing HTTP 500 on every supervisor discount / over-collection approval; `lockedUntil` was unchecked; line discounts exceeding staff cap bypassed approver enforcement. | Fixed positional `compare(password, hash)`, added `lockedUntil` enforcement, and tracked `lineDiscountExceeded` so line discounts > cap strictly require verified `discountApprover`. |
| B3 | **Critical** | Private File Traversal & Support Privacy (`uploadFiles.middleware.js`, `file.module.js`, `support.service.js`) | `resolvePrivateFilePath` lacked strict root-containment check; Owners could access Super Admin `isInternal: true` support attachments; `support.service.js` called `savePrivateFile` with an invalid 2-arg signature; inline PDFs lacked `Content-Security-Policy: sandbox`. | Enforced root containment in `resolvePrivateFilePath`, blocked Owners from downloading internal support files, fixed all 3 `savePrivateFile` calls to `{ file, ownerId, category, subDir: "support", uploadedBy }`, verified active/published `PLATFORM_SERVICE_IMAGE` for Owners, and added `Content-Security-Policy: sandbox` for PDFs. |
| B4 | **Critical** | Cross-Tenant Medicine IDOR (`inventory.service.js`) | Availability search queried `MedicineModel.find` without tenant scope, exposing custom medicines from other tenants. | Scoped query to `{ $or: [{ scope: "global", ownerId: null }, { scope: "tenant", ownerId: user.ownerId }] }`. |
| B5 | **High** | Branch Scope & Cost/Rank Leakage (`inventory.service.js`, `sale.service.js`, `schedule.service.js`, `dashboard.service.js`, `deliveryPerson.service.js`, `supplierLedger.service.js`, `payroll.service.js`) | `getExpiryAlerts` bypassed branch assignment and leaked purchase cost & Owner-only rank to STAFF; `listReturnInspections` exposed `unitCostMinor` to STAFF; several list/create endpoints lacked branch access or tenant `branchId` ownership validation. | Enforced `allowedBranchFilter`, branch ownership checks, and stripped `unitCostMinor`/purchase cost/rank fields for `STAFF`. |
| B6 | **High** | NoSQL Query Injection (`app.js`, `platformService.service.js`) | Unvalidated MongoDB `$`-operator query keys (`$ne`, `category[$ne]`) could reach query handlers; `servePublicServiceImage` did not enforce `OWNER_LOGIN_PAGE` placement. | Added global defense-in-depth middleware rejecting `$`-prefixed, bracketed `[$op]`, or null-byte query keys with HTTP `400` (`INVALID_QUERY_OPERATOR`); guarded `typeof query.category === "string"` and enforced `displayPlacements: OWNER_LOGIN_PAGE`. |
| B7 | **High** | Permissions & Entitlement Gaps (`catalog.service.js`, `transfer.service.js`, `purchase.controller.js`, `purchase.service.js`, `report.controller.js`) | STAFF without `canEditMedicines` could overwrite tenant medicine master fields via catalog link; destination-only STAFF could dispatch source-branch transfers; purchase returns/supplier credits lacked granular permission checks; `invoiceFileId` lacked tenant ownership check; `/reports/branch-comparison` lacked `multiBranchAnalytics` subscription guard. | Enforced `canEditMedicines`, source-branch assignment on dispatch, `canCreatePurchaseReturns`/`canApprovePurchaseReturns`/`canViewSupplierCredits`, `invoiceFileId` ownership verification, and `subscriptionGuard({ feature: "multiBranchAnalytics" })`. |

### 2.2 Critical & High — Backend Finance, Inventory & Transactional Integrity

| # | Severity | Area | Confirmed Finding | Fix Applied |
|---|---|---|---|---|
| F1 | **Critical** | Mongoose 8 Multi-Doc Transaction Crashes (`inventory.service.js`, `transfer.service.js`) | `StockMovementModel.create(movements, { session })` omitted `ordered: true` (required by Mongoose 8 inside sessions when inserting arrays). | Added `ordered: true` across `createStockAdjustment`, `removeStockFromBranch`, `dispatchTransfer`, and `receiveTransfer`. |
| F2 | **Critical** | Sales Return Proration & Cancelled Sale Guard (`sale.service.js`) | `createReturn` loaded `origSale` outside transaction, allowed returns on `CANCELLED` sales, and prorated invoice discount over gross subtotal (double-discounting line discounts and including delivery fees). | Reloaded `origSale` inside `runInTransaction`, rejected `CANCELLED` sales, and fixed proration using `netAfterLineDiscounts` with BigInt half-up rounding. |
| F3 | **Critical** | Payroll Crashes (`expense.model.js`, `payroll.service.js`) | `ExpenseModel.paymentMethod` only allowed `cash`, crashing non-cash (`bank_transfer`, `wallet`, `visa`) payroll payouts; `approveEmployeeAdjustment` with `collectCashNow: true` crashed without an open shift (`shiftId` required). | Expanded `ExpenseModel.paymentMethod` enum to `Object.values(PaymentMethodEnum)` (manual drawer expenses remain cash-only in `expense.service.js`), and required an active open shift when `collectCashNow === true`. |
| F4 | **Critical** | Delivery Reversal Debt Leak (`delivery.service.js`) | `reverseDeliveryCollection` did not reverse `customer_unpaid` shortfall debt (`settledUnpaidDebtMinor`), leaving permanent customer balance drift. | Reversed `settledUnpaidDebtMinor`, incremented `CustomerModel.balanceMinor`, and appended a compensating `CustomerLedgerModel` entry inside the transaction. |
| F5 | **High** | P&L COGS, Inventory Valuation & Payroll Liabilities (`profit.service.js`) | Restocked quarantined/failed-delivery returns (`ReturnInspectionModel`) were omitted from COGS recovery; `computeInventoryValuation` multiplied strip quantities by whole-pack retail price; `EmployeeAdjustmentModel` netted bonuses/deductions across different employees. | Added `ReturnInspectionModel` (`restocked_sellable`) aggregation to `restockedCogsMinor`, computed strip-level retail price via `$lookup` on `medicines`, and grouped employee liabilities per `$employeeId` with branch filter. |
| F6 | **High** | Daily Closing, Expense Void & Purchase Cancel Races (`dailyClosing.service.js`, `expense.service.js`, `purchase.service.js`) | Order-dependent `Math.max(0, ...)` clamping on expense void reversals in daily closing; non-atomic `voidExpense` double-void race; non-atomic `cancelPurchase` status check race. | Separated `grossCashExpensesMinor` and `expenseVoidReversalsMinor`; made `voidExpense` and `cancelPurchase` (`{ new: false }`) atomic conditional updates. |
| F7 | **High** | Forecasting STAFF Crash & Resilience (`forecasting.service.js`, `whatsapp.metaClient.js`, `main.js`, `connection.db.js`, `scheduler.service.js`, `config.js`) | STAFF users hit `BSONError` 500 when `branchScope` was `{ $in: [...] }`; Meta Graph calls had no timeout; hardcoded Google/Cloudflare DNS override; missing graceful shutdown, DB pool tuning, scheduler overlap lock, and production `CORS_ORIGINS` fail-fast check; missing compound DB indexes. | Fixed `$in` handling in forecasting, added 15s `AbortController` timeouts to all 7 Meta calls, env-gated `CUSTOM_DNS_SERVERS`, added `SIGTERM`/`SIGINT` graceful shutdown + `stopScheduler()` + `hourlyRunning` guard + production `CORS_ORIGINS` assertion + compound indexes on `return_inspections`, `stock_batches`, and `employee_adjustments`. |

### 2.3 Critical & High — Frontend Security, Stability, UX, RTL & Dark Mode

| # | Severity | Area | Confirmed Finding | Fix Applied |
|---|---|---|---|---|
| U1 | **Critical** | Stored XSS in Printable Transfer Voucher (`TransfersWorkbench.tsx`) | Unescaped medicine/branch/reference strings interpolated into printable HTML window. | Added strict `escapeHtml()` escaping every interpolated value; fixed route arrows for RTL (`rtl:rotate-180`). |
| U2 | **High** | Open Redirect & Login Session Race (`safeRedirect.ts`, `SigninForm.tsx`) | `safeRedirect` allowed backslash/control-character bypasses (`/\evil.com`); `router.push() + window.location.reload()` raced NextAuth cookie propagation; `handleResend` lacked `try/finally` guard. | Hardened `safeRedirect` with URL origin normalization + backslash/control-char rejection (backed by unit tests); switched login transition to `window.location.assign(target)`; guarded `handleResend`. |
| U3 | **High** | Proxy Timeout & Header Hardening (`src/lib/proxyFetch.ts` + all 9 `src/app/api/**` proxy routes) | Proxy routes had no upstream timeout, uncaught network errors, and lacked `X-Content-Type-Options: nosniff`. | Created shared `proxyFetch` with 30s/60s `AbortController` timeouts, clean `504`/`502` JSON errors, and `nosniff` across all 9 proxy routes. |
| U4 | **High** | Double-Submit & Data Bugs (`PendingDeliveriesPanel.tsx`, `RemoveStockModal.tsx`, `SalesView.tsx`, `OwnerDashboardView.tsx`, `global-error.tsx`) | `singleFlight.run` wrapped synchronous `startTransition` instead of awaiting completion; `RemoveStockModal` broke on inventories >100 SKUs; `SalesView` returns/inspections cached stale data; Gross Profit COGS hint rendered raw number instead of `<Money />`; missing root `global-error.tsx`. | Fixed `runTransition` Promise + stable reversal `idempotencyKey`, computed `maxAvailableBase` from non-expired batches fallback, set `staleTimeMs: 0` on returns/inspections, rendered `<Money minor={k.cogsMinor} />` in widened `StatCard` hint, and added `src/app/global-error.tsx`. |
| U5 | **Medium/High** | Dark Mode, Accessibility, Responsive, Destructive Guards & Lint (`DashboardCharts.tsx`, `ProfitableMedicinesSection.tsx`, `AppShell.tsx`, `PurchasesView.tsx`, `DataTable.tsx`, `SearchInput.tsx`, `AIProcessingOverlay.tsx`, `MySubscriptionView.tsx`, `PharmacyProfilePanel.tsx`, `WorkspaceCustomizationPanel.tsx`, `AdminPlatformServicesView.tsx`, `PosView.tsx`, `AvailabilityView.tsx`) | Recharts tooltips unreadable in dark mode; mobile drawer lacked `role="dialog"`, `aria-modal`, `Escape` handler, and `max-w-[85vw]`; 3-col purchase summary cramped at 320px; missing localized confirm dialogs on destructive actions; 1 ESLint error + 12 warnings. | Styled Recharts tooltips with theme CSS variables, hardened mobile drawer accessibility & viewport bounds, switched purchase summary to `grid-cols-1 sm:grid-cols-3`, added localized `confirmDialog` + `safeAction`, and resolved all ESLint errors/warnings (0 errors, 0 warnings). |

---

## 3. Verification Executed (After Final Code Edits)

| Suite / Gate | Command | Result | Details |
|---|---|---|---|
| **Backend Unit & Regression Tests** | `$env:NODE_ENV='test'; node --test --test-concurrency=1 <37 unit test files>` | **PASS (195 / 195)** | 24 suites, 0 failed, 0 skipped (includes new `tests/production-readiness.unit.test.js` 6/6 and fixed `inventory-forecasting` 10/10 & `supplier-ledger-immutability` 5/5). |
| **Backend Live-DB Integration Tests** | `tests/barcode.integration.test.js`, `tests/pharmacy.integration.test.js` | **NOT RUN (No Live MongoDB in Sandbox)** | Require live MongoDB replica set (`127.0.0.1:27017?replicaSet=rs0`); must run on staging before production launch. |
| **Frontend i18n Key Parity** | `npm run check:i18n` | **PASS** | `i18n OK (2255 keys)` — 0 missing or unknown keys. |
| **Frontend ESLint** | `npm run lint` | **PASS** | 0 errors, 0 warnings. |
| **Frontend TypeScript** | `npx tsc --noEmit` | **PASS** | 0 type errors. |
| **Frontend Vitest Suite** | `npx vitest run` | **PASS (35 / 35 files, 116 / 116 tests)** | Includes new `safeRedirect.test.ts` (4/4) and stabilized `WhatsappMultiTenantUI.test.tsx` (3/3). |
| **Frontend Production Build** | `npm run build` | **PASS (57 / 57 routes)** | Next.js 16.2.1 Turbopack build + TypeScript check completed cleanly with 0 errors. |

---

## 4. Remaining Documented Limitations & Post-Launch Optimizations

1. **In-Memory Rate Limiting (`express-rate-limit`)**: Ideal for the single-instance VPS deployment (`ecosystem.config.cjs`). Before scaling to multiple backend nodes/workers, configure a shared Redis store (`rate-limit-redis`).
2. **Per-Medicine Profitability Report (`profitability.service.js`)**: Primary P&L (`profit.service.js`) now deducts `ReturnInspectionModel` restocked COGS accurately; aligning the secondary per-medicine profitability drilldown with `ReturnInspectionModel` is recommended as a minor post-launch enhancement.
3. **Inline Bilingual Strings in `SigninForm.tsx`**: Functional in both Arabic and English; migrating the remaining inline `isAr ? ... : ...` strings into `dictionaries.ts` can be scheduled as low-priority cleanup.
4. **Live MongoDB Integration Suite**: Execute `npm test` (all 39 test files including `barcode.integration.test.js` and `pharmacy.integration.test.js`) against a staging MongoDB replica set prior to cutover.
