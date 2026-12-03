"use client";

import { useRef, useState, useTransition } from "react";
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiDownload,
  FiLock,
  FiRefreshCw,
  FiUnlock,
} from "react-icons/fi";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import Money from "@/components/shared/money/Money";
import AppButton from "@/components/shared/app-button/AppButton";
import ReasonDialog from "@/components/shared/modal/ReasonDialog";
import CachedDataNotice from "@/components/cache/CachedDataNotice";
import UnconfirmedTransactionAlert from "@/components/network/UnconfirmedTransactionAlert";
import { useT } from "@/i18n/LocaleProvider";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import { usePreservedState, useScrollRestoration } from "@/hooks/usePreservedState";
import { useSingleFlight } from "@/hooks/useSingleFlight";
import { useTransactionGuard } from "@/hooks/useTransactionGuard";
import { invalidateAfterMutation } from "@/lib/cacheInvalidation";
import { formatDay, todayISO } from "@/lib/format";
import { makeIdempotencyKey } from "@/lib/idempotency";
import { parseMinor } from "@/lib/money";
import { useAppSelector } from "@/redux/store/hooks";
import {
  createDailyClosingAction,
  getDailyClosingsAction,
  previewDailyClosingAction,
  reopenDailyClosingAction,
} from "@/services/actions/dailyClosing.action";
import { notify } from "@/services/utils/helpers/alerts";
import { isConnectivityError } from "@/services/utils/httpError";
import { safeAction } from "@/services/utils/safeAction";
import type { Paginated } from "@/services/types/api_interface";
import type {
  DailyClosingRecord,
  DailyClosingSummary,
} from "@/services/types/dailyClosing_interface";

export default function DailyClosingView({
  initialBranchId,
  initialPreview,
  initialPreviewError = null,
  initialHistory,
  isOwner,
}: {
  initialBranchId: string;
  initialPreview: DailyClosingSummary | null;
  initialPreviewError?: string | null;
  initialHistory: Paginated<DailyClosingRecord>;
  isOwner: boolean;
}) {
  const { t, locale } = useT();
  const profile = useAppSelector((s) => s.user.profile);
  const branches = useAppSelector((s) => s.user.branches);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);

  const canClose =
    isOwner || Boolean(profile?.permissions?.canPerformDailyClosing);
  const canReopen =
    isOwner || Boolean(profile?.permissions?.canReopenDailyClosing);

  useScrollRestoration("daily-closing");

  const [branchOverride, setBranchOverride] = useState("");
  const branchId =
    branchOverride || selectedBranchId || initialBranchId || branches[0]?._id || "";
  const [closingDate, setClosingDate] = useState(
    () =>
      initialPreview?.closingDate ?? initialPreview?.businessDate ?? todayISO(),
  );
  const [openingCashMajor, setOpeningCashMajor] = useState("");
  const [actualCashMajor, setActualCashMajor] = useState("");
  const [notes, setNotes] = useState("");

  const singleFlight = useSingleFlight();
  const closingTxGuard = useTransactionGuard("daily_closing");
  const closingKeyRef = useRef<string>(makeIdempotencyKey("dc"));
  const [page, setPage] = usePreservedState("dailyClosing:page", 1);
  const [reopenTarget, setReopenTarget] = useState<DailyClosingRecord | null>(
    null,
  );
  const [pending, startTransition] = useTransition();

  const ssrDate = initialPreview?.closingDate ?? initialPreview?.businessDate;
  const previewMatchesSsr =
    Boolean(initialPreview) &&
    branchId === initialBranchId &&
    (!ssrDate || ssrDate === closingDate);

  // Financial preview ALWAYS revalidates live (staleTimeMs: 0) and NEVER displays stale figures on error
  const previewQuery = useCachedQuery<DailyClosingSummary>({
    domain: "daily-closing:preview",
    params: { branchId, closingDate },
    tags: ["daily-closing"],
    staleTimeMs: 0,
    enabled: Boolean(branchId),
    branchIdOverride: branchId || null,
    initialData: previewMatchesSsr && initialPreview ? initialPreview : undefined,
    initialParamsMatch: previewMatchesSsr,
    keepPreviousData: false,
    clearDataOnError: true,
    fetcher: async () => {
      const openingMinor = openingCashMajor.trim()
        ? (parseMinor(openingCashMajor) ?? undefined)
        : undefined;
      const res = await previewDailyClosingAction({
        branchId,
        closingDate,
        openingCashMinor: openingMinor,
      });
      if (!res.ok) return res;
      return { ok: true, data: res.data.data };
    },
  });

  const historyMatchesSsr = page === 1 && branchId === initialBranchId;
  const historyQuery = useCachedQuery<Paginated<DailyClosingRecord>>({
    domain: "daily-closing:history",
    params: { page, branchId: branchId || "all" },
    tags: ["daily-closing"],
    staleTimeMs: 30_000,
    enabled: Boolean(branchId),
    branchIdOverride: branchId || null,
    initialData: historyMatchesSsr ? initialHistory : undefined,
    initialParamsMatch: historyMatchesSsr,
    fetcher: async () => {
      const res = await getDailyClosingsAction({
        page,
        limit: 20,
        branchId: branchId || undefined,
      });
      if (!res.ok) return res;
      return { ok: true, data: res.data.data };
    },
  });

  const preview = previewQuery.data ?? null;
  const previewError = previewQuery.error
    ? previewQuery.error.issues?.length
      ? previewQuery.error.issues.join(" · ")
      : previewQuery.error.message
    : !preview
      ? initialPreviewError
      : null;
  const history = historyQuery.data ?? initialHistory;
  const isBusy =
    pending || previewQuery.isLoading || previewQuery.isRefreshing;

  const loadPreview = () => {
    void previewQuery.refetch({ force: true });
  };

  const loadHistory = (nextPage?: number) => {
    if (nextPage !== undefined && nextPage !== page) {
      setPage(nextPage);
      return;
    }
    void historyQuery.refetch({ force: true });
  };

  const actualMinor = parseMinor(actualCashMajor) ?? 0;
  const liveDiffMinor = preview ? actualMinor - preview.expectedCashMinor : 0;
  const liveStatus =
    liveDiffMinor === 0
      ? "balanced"
      : liveDiffMinor > 0
        ? "surplus"
        : "shortage";

  const handleCloseDay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchId || !canClose || closingTxGuard.isUnconfirmed) return;
    void singleFlight.run("daily-closing-submit", () =>
      new Promise<void>((resolve) => {
        startTransition(async () => {
          try {
            const idempotencyKey = closingKeyRef.current;
            const res = await safeAction(() =>
              createDailyClosingAction({
                branchId,
                closingDate,
                openingCashMinor: openingCashMajor.trim()
                  ? (parseMinor(openingCashMajor) ?? undefined)
                  : undefined,
                actualCashMinor: actualMinor,
                notes: notes.trim() || undefined,
                idempotencyKey,
              }),
            );
            if (!res.ok) {
              if (isConnectivityError(res.error)) {
                closingTxGuard.markUnconfirmed(idempotencyKey);
                return;
              }
              return notify.apiError(res.error, { isCriticalMutation: true });
            }
            closingTxGuard.clearUnconfirmed();
            closingKeyRef.current = makeIdempotencyKey("dc");
            notify.success(t("closing.closedSuccess"));
            setActualCashMajor("");
            setNotes("");
            invalidateAfterMutation("daily_closing_changed");
            setPage(1);
          } finally {
            resolve();
          }
        });
      }),
    );
  };

  const handleReopenConfirm = async (reason: string) => {
    if (!reopenTarget) return;
    const res = await reopenDailyClosingAction(reopenTarget._id, reason);
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("closing.reopenedSuccess"));
    setReopenTarget(null);
    invalidateAfterMutation("daily_closing_changed");
  };

  const columns: Column<DailyClosingRecord>[] = [
    {
      key: "closingNumber",
      header: t("closing.closingNumber"),
      cell: (r) => (
        <span className="font-mono text-xs font-bold">{r.closingNumber}</span>
      ),
    },
    {
      key: "closingDate",
      header: t("app.date"),
      cell: (r) => (
        <span className="text-xs">
          {r.closingDate || r.businessDate
            ? formatDay(r.closingDate ?? r.businessDate, locale)
            : "—"}
        </span>
      ),
    },
    {
      key: "branch",
      header: t("purchase.branch"),
      cell: (r) =>
        typeof r.branchId === "object" && r.branchId ? r.branchId.name : "—",
    },
    {
      key: "netRevenue",
      header: t("closing.netCollectedRevenue"),
      align: "end",
      cell: (r) => <Money minor={r.netDailyRevenueMinor} tone="deposit" />,
    },
    {
      key: "expectedCash",
      header: t("closing.expectedDrawerCash"),
      align: "end",
      cell: (r) => <Money minor={r.expectedCashMinor} />,
    },
    {
      key: "actualCash",
      header: t("closing.actualCountedCash"),
      align: "end",
      cell: (r) => <Money minor={r.actualCashMinor} />,
    },
    {
      key: "diff",
      header: t("closing.difference"),
      align: "end",
      cell: (r) => (
        <div className="flex items-center justify-end gap-1.5">
          <Money minor={r.differenceMinor} />
          <StatusBadge value={r.discrepancyStatus} />
        </div>
      ),
    },
    {
      key: "status",
      header: t("app.status"),
      cell: (r) => <StatusBadge value={r.status} />,
    },
    {
      key: "actions",
      header: t("app.actions"),
      align: "end",
      cell: (r) => (
        <div className="flex justify-end gap-1.5">
          <a
            href={`/api/daily-closing/${r._id}/pdf?lang=${locale}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-8 items-center gap-1 rounded-xl border border-input bg-background px-2.5 text-xs font-semibold hover:bg-accent"
          >
            <FiDownload className="size-3.5" />
            PDF
          </a>
          {canReopen && r.status === "closed" && (
            <AppButton
              size="sm"
              variant="outline"
              onClick={() => setReopenTarget(r)}
            >
              <FiUnlock className="size-3.5" />
              {t("closing.reopen")}
            </AppButton>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 p-4 lg:p-6">
      {/* Controls Bar */}
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div>
          <label className="mb-1 block text-xs font-semibold text-muted-foreground">
            {t("purchase.branch")}
          </label>
          <select
            value={branchId}
            onChange={(e) => setBranchOverride(e.target.value)}
            className="h-10 rounded-xl border border-input bg-background px-3 text-xs font-semibold outline-none"
          >
            {branches.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-muted-foreground">
            {t("closing.date")}
          </label>
          <input
            type="date"
            value={closingDate}
            onChange={(e) => setClosingDate(e.target.value)}
            className="h-10 rounded-xl border border-input bg-background px-3 text-xs outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-muted-foreground">
            {t("closing.openingCashOverride")}
          </label>
          <input
            type="text"
            dir="ltr"
            inputMode="decimal"
            placeholder={
              preview ? (preview.openingCashMinor / 100).toFixed(2) : "0.00"
            }
            value={openingCashMajor}
            onChange={(e) => setOpeningCashMajor(e.target.value)}
            className="num h-10 w-36 rounded-xl border border-input bg-background px-3 text-xs outline-none"
          />
        </div>
        <AppButton
          type="button"
          variant="outline"
          loading={isBusy}
          onClick={() => loadPreview()}
        >
          <FiRefreshCw className="size-4" />
          {t("app.refresh")}
        </AppButton>
      </div>

      <CachedDataNotice
        isOfflineData={previewQuery.isOfflineData}
        isRefreshing={previewQuery.isRefreshing}
      />

      {/* Preview Error State (never display misleading zero or stale figures) */}
      {previewError && !preview && (
        <div
          role="alert"
          data-testid="daily-closing-preview-error"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm"
        >
          <div className="flex items-start gap-2.5">
            <FiAlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" />
            <div className="space-y-0.5">
              <div className="font-bold text-foreground">{t("error.title")}</div>
              <p className="text-xs text-muted-foreground">{previewError}</p>
            </div>
          </div>
          <AppButton
            type="button"
            size="sm"
            variant="outline"
            loading={isBusy}
            onClick={() => loadPreview()}
          >
            <FiRefreshCw className="size-3.5" />
            {t("app.retry")}
          </AppButton>
        </div>
      )}

      {/* Live Preview Grid */}
      {preview && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Payment Methods Breakdown & Revenue Summary */}
          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold">
                  {t("closing.paymentBreakdown")}
                </h2>
                <span className="rounded-lg bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                  {formatDay(
                    preview.closingDate ?? preview.businessDate ?? closingDate,
                    locale,
                  )}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-start text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="py-2 text-start">{t("payment.methods")}</th>
                      <th className="py-2 text-end">{t("closing.sales")}</th>
                      <th className="py-2 text-end">
                        {t("closing.collections")}
                      </th>
                      <th className="py-2 text-end">{t("closing.refunds")}</th>
                      <th className="py-2 text-end">{t("closing.net")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {[
                      {
                        key: "cash",
                        sales: preview.cashSalesMinor,
                        col: preview.cashCollectionsMinor,
                        ref: preview.cashRefundsMinor,
                        net: preview.netCashMinor,
                      },
                      {
                        key: "wallet",
                        sales: preview.walletSalesMinor,
                        col: preview.walletCollectionsMinor,
                        ref: preview.walletRefundsMinor,
                        net: preview.netWalletMinor,
                      },
                      {
                        key: "bank_transfer",
                        sales: preview.bankTransferSalesMinor,
                        col: preview.bankTransferCollectionsMinor,
                        ref: preview.bankTransferRefundsMinor,
                        net: preview.netBankTransferMinor,
                      },
                      {
                        key: "visa",
                        sales: preview.visaSalesMinor,
                        col: preview.visaCollectionsMinor,
                        ref: preview.visaRefundsMinor,
                        net: preview.netVisaMinor,
                      },
                    ].map((row) => (
                      <tr key={row.key}>
                        <td className="py-2">
                          <StatusBadge value={row.key} />
                        </td>
                        <td className="py-2 text-end">
                          <Money minor={row.sales} />
                        </td>
                        <td className="py-2 text-end">
                          <Money minor={row.col} />
                        </td>
                        <td className="py-2 text-end text-destructive">
                          -<Money minor={row.ref} />
                        </td>
                        <td className="py-2 text-end font-bold">
                          <Money minor={row.net} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-3">
                <div className="rounded-xl bg-emerald-500/10 p-3">
                  <div className="text-[11px] text-muted-foreground">
                    {t("closing.netCollectedRevenue")}
                  </div>
                  <div className="mt-1 text-base font-extrabold text-emerald-700 dark:text-emerald-300">
                    <Money minor={preview.netDailyRevenueMinor} />
                  </div>
                </div>
                <div className="rounded-xl bg-amber-500/10 p-3">
                  <div className="text-[11px] text-muted-foreground">
                    {t("closing.unpaidReceivables")}
                  </div>
                  <div className="mt-1 text-base font-extrabold text-amber-800 dark:text-amber-300">
                    <Money minor={preview.unpaidTransferredToCustomerMinor} />
                  </div>
                </div>
                <div className="rounded-xl bg-muted/40 p-3">
                  <div className="text-[11px] text-muted-foreground">
                    {t("closing.mixedSales")} ({preview.mixedSalesCount})
                  </div>
                  <div className="mt-1 text-base font-extrabold">
                    <Money minor={preview.mixedSalesTotalMinor} />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Strictly Cash-Only Physical Drawer Reconciliation */}
          <div className="lg:col-span-5">
            <form
              onSubmit={handleCloseDay}
              className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">
                  {t("closing.cashDrawerTitle")}
                </h2>
                {preview.alreadyClosed && (
                  <StatusBadge value="closed" label={t("closing.alreadyClosed")} />
                )}
              </div>

              <p className="rounded-xl bg-sky-500/10 px-3 py-2 text-[11px] font-medium text-sky-900 dark:text-sky-200">
                {t("closing.cashOnlyDrawerRule")}
              </p>

              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t("closing.openingCash")}
                  </span>
                  <Money minor={preview.openingCashMinor} />
                </div>
                <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
                  <span>+ {t("closing.cashSales")}</span>
                  <Money minor={preview.cashSalesMinor} />
                </div>
                <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
                  <span>+ {t("closing.cashCollections")}</span>
                  <Money minor={preview.cashCollectionsMinor} />
                </div>
                {preview.cashDepositsMinor > 0 && (
                  <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
                    <span>+ {t("closing.cashDeposits")}</span>
                    <Money minor={preview.cashDepositsMinor} />
                  </div>
                )}
                <div className="flex justify-between text-destructive">
                  <span>- {t("closing.cashRefunds")}</span>
                  <Money minor={preview.cashRefundsMinor} />
                </div>
                <div className="flex justify-between text-destructive">
                  <span>- {t("closing.cashExpenses")}</span>
                  <Money minor={preview.cashExpensesMinor} />
                </div>
                {preview.cashWithdrawalsMinor > 0 && (
                  <div className="flex justify-between text-destructive">
                    <span>- {t("closing.cashWithdrawals")}</span>
                    <Money minor={preview.cashWithdrawalsMinor} />
                  </div>
                )}
                <div className="flex justify-between border-t border-border pt-2 text-sm font-extrabold">
                  <span>{t("closing.expectedDrawerCash")}</span>
                  <Money minor={preview.expectedCashMinor} />
                </div>
              </div>

              {canClose && !preview.alreadyClosed && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      {t("closing.actualCountedCash")} *
                    </label>
                    <input
                      required
                      type="text"
                      dir="ltr"
                      inputMode="decimal"
                      placeholder="0.00"
                      value={actualCashMajor}
                      onChange={(e) => setActualCashMajor(e.target.value)}
                      className="num h-11 w-full rounded-xl border border-input bg-background px-3 text-lg font-bold outline-none focus:border-main-color"
                    />
                  </div>

                  {actualCashMajor.trim() !== "" && (
                    <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 p-3 text-xs font-bold">
                      <span>{t("closing.difference")}</span>
                      <div className="flex items-center gap-2">
                        <Money minor={liveDiffMinor} />
                        <StatusBadge value={liveStatus} />
                      </div>
                    </div>
                  )}

                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={`${t("app.notes")} (${t("app.optional")})`}
                    className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
                  />

                  {closingTxGuard.isUnconfirmed && (
                    <UnconfirmedTransactionAlert
                      verifying={closingTxGuard.verifying}
                      onVerify={() =>
                        void closingTxGuard.verify({
                          onAlreadyCompleted: () => {
                            closingKeyRef.current = makeIdempotencyKey("dc");
                            setActualCashMajor("");
                            setNotes("");
                            invalidateAfterMutation("daily_closing_changed");
                            setPage(1);
                          },
                        })
                      }
                      onDismiss={closingTxGuard.clearUnconfirmed}
                    />
                  )}

                  <AppButton
                    type="submit"
                    className="h-11 w-full"
                    loading={pending}
                    disabled={closingTxGuard.isUnconfirmed}
                  >
                    <FiLock className="size-4" />
                    {t("closing.submitCloseDay")}
                  </AppButton>
                </>
              )}

              {preview.alreadyClosed && preview.existingClosingId && (
                <div className="flex items-center justify-between rounded-xl bg-emerald-500/15 p-3 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  <span className="flex items-center gap-1.5">
                    <FiCheckCircle className="size-4" />
                    {t("closing.alreadyClosedHint")}
                  </span>
                  <a
                    href={`/api/daily-closing/${preview.existingClosingId}/pdf?lang=${locale}`}
                    target="_blank"
                    rel="noreferrer"
                    className="underline"
                  >
                    PDF
                  </a>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Historical Closings Table */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold">{t("closing.historyTitle")}</h3>
        <DataTable
          columns={columns}
          rows={history.data}
          rowKey={(r) => r._id}
          loading={pending || historyQuery.isLoading}
          storageKey="daily-closings-history"
        />
        <TablePagination
          meta={history.meta}
          onPage={(p) => {
            loadHistory(p);
          }}
        />
      </div>

      <ReasonDialog
        open={!!reopenTarget}
        onClose={() => setReopenTarget(null)}
        title={`${t("closing.reopen")} — ${reopenTarget?.closingNumber ?? ""}`}
        label={t("closing.reopenReason")}
        confirmText={t("closing.reopen")}
        onConfirm={handleReopenConfirm}
      />
    </div>
  );
}
