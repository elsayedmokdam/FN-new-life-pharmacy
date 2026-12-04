"use client";

import { useRef, useState, useTransition } from "react";
import {
  FiCheckCircle,
  FiDollarSign,
  FiEye,
  FiTruck,
  FiUpload,
  FiXCircle,
} from "react-icons/fi";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import SearchInput from "@/components/shared/search-input/SearchInput";
import FilterSelect from "@/components/shared/filter-select/FilterSelect";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import Money from "@/components/shared/money/Money";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import CachedDataNotice from "@/components/cache/CachedDataNotice";
import { useT } from "@/i18n/LocaleProvider";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import { invalidateAfterMutation } from "@/lib/cacheInvalidation";
import { formatDateTime } from "@/lib/format";
import { makeIdempotencyKey } from "@/lib/idempotency";
import { parseMinor, minorToInput } from "@/lib/money";
import { useAppSelector } from "@/redux/store/hooks";
import {
  cancelDeliveryAction,
  listPendingDeliveriesAction,
  reconcileDeliveryCollectionAction,
  updateDeliveryStatusAction,
} from "@/services/actions/delivery.action";
import { notify } from "@/services/utils/helpers/alerts";
import { safeAction } from "@/services/utils/safeAction";
import type { PendingDeliveriesResponse } from "@/services/types/delivery_interface";
import type { DeliveryStatus, PaymentMethod } from "@/services/types/enums";
import type { SaleInvoice } from "@/services/types/sale_interface";

const NEXT_STATUS_ACTION: Record<
  string,
  {
    next: Extract<
      DeliveryStatus,
      | "out_for_delivery"
      | "delivered_awaiting_collection"
      | "returned_awaiting_reconciliation"
    >;
    labelKey: string;
  }
> = {
  preparing: {
    next: "out_for_delivery",
    labelKey: "delivery.markOutForDelivery",
  },
  out_for_delivery: {
    next: "delivered_awaiting_collection",
    labelKey: "delivery.markDelivered",
  },
  delivered_awaiting_collection: {
    next: "returned_awaiting_reconciliation",
    labelKey: "delivery.markReturnedToBranch",
  },
};

export default function PendingDeliveriesPanel({
  onOpenDetail,
}: {
  onOpenDetail: (saleId: string) => void;
}) {
  const { t, locale } = useT();
  const profile = useAppSelector((s) => s.user.profile);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);
  const isOwner = profile?.role === "owner";
  const canManage =
    isOwner || profile?.permissions?.canManageDeliveryInvoices !== false;
  const canReconcile =
    isOwner || Boolean(profile?.permissions?.canReconcileDeliveryCash);
  const canCancel =
    isOwner || Boolean(profile?.permissions?.canCancelDeliveryInvoices);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [includeSettled, setIncludeSettled] = useState(false);
  const [busy, startTransition] = useTransition();

  // Reconciliation Modal state
  const [collectTarget, setCollectTarget] = useState<SaleInvoice | null>(null);
  const [collectedMajor, setCollectedMajor] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [shortfallAttribution, setShortfallAttribution] = useState<
    "customer_unpaid" | "rider_shortage" | ""
  >("");
  const [discrepancyReason, setDiscrepancyReason] = useState("");
  const [notes, setNotes] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const idempotencyRef = useRef<string>(makeIdempotencyKey("dcol"));

  // Cancel/Fail Modal state
  const [cancelTarget, setCancelTarget] = useState<SaleInvoice | null>(null);
  const [cancelStatus, setCancelStatus] = useState<"cancelled" | "failed">(
    "cancelled",
  );
  const [cancelReason, setCancelReason] = useState("");

  const query = useCachedQuery<PendingDeliveriesResponse>({
    domain: "sales:deliveries",
    params: {
      page,
      search: search || undefined,
      deliveryStatus: statusFilter || undefined,
      includeSettled,
      branchId: selectedBranchId || undefined,
    },
    tags: ["deliveries", "sales"],
    staleTimeMs: 20_000,
    fetcher: async () => {
      const res = await listPendingDeliveriesAction({
        page,
        limit: 25,
        search: search || undefined,
        deliveryStatus: statusFilter || undefined,
        includeSettled,
        branchId: selectedBranchId || undefined,
      });
      if (!res.ok) return res;
      return { ok: true, data: res.data.data };
    },
  });

  const rows = query.data?.data ?? [];
  const summary = query.data?.summary ?? {
    pendingCount: 0,
    pendingExpectedMinor: 0,
    pendingTotalMinor: 0,
  };

  const handleAdvanceStatus = (
    sale: SaleInvoice,
    next: Extract<
      DeliveryStatus,
      | "out_for_delivery"
      | "delivered_awaiting_collection"
      | "returned_awaiting_reconciliation"
    >,
  ) => {
    startTransition(async () => {
      const res = await safeAction(() =>
        updateDeliveryStatusAction(sale._id, { deliveryStatus: next }),
      );
      if (!res.ok) return notify.apiError(res.error);
      invalidateAfterMutation("delivery_mutated");
      query.refetch({ force: true });
      notify.success(t("delivery.statusUpdated"));
    });
  };

  const openCollectModal = (sale: SaleInvoice) => {
    const expected = sale.unpaidMinor ?? sale.totalMinor - (sale.paidMinor ?? 0);
    setCollectTarget(sale);
    setCollectedMajor(minorToInput(expected));
    setPaymentMethod("cash");
    setReferenceNumber("");
    setShortfallAttribution("");
    setDiscrepancyReason("");
    setNotes("");
    setReceiptFile(null);
    idempotencyRef.current = makeIdempotencyKey("dcol");
  };

  const expectedMinor = collectTarget
    ? Math.max(
        0,
        collectTarget.unpaidMinor ??
          collectTarget.totalMinor - (collectTarget.paidMinor ?? 0),
      )
    : 0;
  const parsedCollectedMinor = Math.max(0, parseMinor(collectedMajor) ?? 0);
  const shortfallMinor =
    parsedCollectedMinor < expectedMinor
      ? expectedMinor - parsedCollectedMinor
      : 0;
  const excessMinor =
    parsedCollectedMinor > expectedMinor
      ? parsedCollectedMinor - expectedMinor
      : 0;
  const hasDiscrepancy = shortfallMinor > 0 || excessMinor > 0;

  const submitCollection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectTarget) return;
    if (hasDiscrepancy && discrepancyReason.trim().length < 3) {
      return notify.error(t("delivery.discrepancyReasonRequired"));
    }
    if (shortfallMinor > 0 && !shortfallAttribution) {
      return notify.error(t("delivery.shortfallAttributionRequired"));
    }
    if (shortfallAttribution === "customer_unpaid" && !collectTarget.customerId) {
      return notify.error(t("delivery.customerRequiredForUnpaid"));
    }

    startTransition(async () => {
      let payload: FormData | Parameters<typeof reconcileDeliveryCollectionAction>[1];
      if (receiptFile) {
        const fd = new FormData();
        fd.append("collectedAmountMinor", String(parsedCollectedMinor));
        fd.append("paymentMethod", paymentMethod);
        if (referenceNumber.trim())
          fd.append("referenceNumber", referenceNumber.trim());
        if (shortfallMinor > 0 && shortfallAttribution)
          fd.append("shortfallAttribution", shortfallAttribution);
        if (hasDiscrepancy && discrepancyReason.trim())
          fd.append("discrepancyReason", discrepancyReason.trim());
        if (notes.trim()) fd.append("notes", notes.trim());
        fd.append("idempotencyKey", idempotencyRef.current);
        fd.append("receipt", receiptFile);
        payload = fd;
      } else {
        payload = {
          collectedAmountMinor: parsedCollectedMinor,
          paymentMethod,
          referenceNumber: referenceNumber.trim() || undefined,
          shortfallAttribution:
            shortfallMinor > 0 && shortfallAttribution
              ? shortfallAttribution
              : null,
          discrepancyReason: hasDiscrepancy
            ? discrepancyReason.trim()
            : undefined,
          notes: notes.trim() || undefined,
          idempotencyKey: idempotencyRef.current,
        };
      }

      const res = await safeAction(() =>
        reconcileDeliveryCollectionAction(collectTarget._id, payload),
      );
      if (!res.ok) return notify.apiError(res.error);
      invalidateAfterMutation("delivery_mutated");
      query.refetch({ force: true });
      setCollectTarget(null);
      notify.success(t("delivery.collectionReconciled"));
    });
  };

  const submitCancel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    if (cancelReason.trim().length < 3) {
      return notify.error(t("delivery.cancelReasonRequired"));
    }
    startTransition(async () => {
      const res = await safeAction(() =>
        cancelDeliveryAction(cancelTarget._id, {
          status: cancelStatus,
          reason: cancelReason.trim(),
        }),
      );
      if (!res.ok) return notify.apiError(res.error);
      invalidateAfterMutation("delivery_mutated");
      query.refetch({ force: true });
      setCancelTarget(null);
      setCancelReason("");
      notify.success(t("delivery.cancelledRestored"));
    });
  };

  const columns: Column<SaleInvoice>[] = [
    {
      key: "invoiceNumber",
      header: t("purchase.invoiceNumber"),
      cell: (s) => (
        <div>
          <span className="font-mono font-semibold">{s.invoiceNumber}</span>
          <div className="text-[11px] text-muted-foreground">
            {formatDateTime(s.soldAt, locale)}
          </div>
        </div>
      ),
    },
    {
      key: "customer",
      header: t("customer.title"),
      cell: (s) => (
        <div className="text-xs">
          <div className="font-semibold text-foreground">
            {s.customer?.name || s.deliveryPhone || s.customer?.phone || "—"}
          </div>
          {s.deliveryAddress && (
            <div className="max-w-[200px] truncate text-muted-foreground">
              {s.deliveryAddress}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "assignee",
      header: t("delivery.assignee"),
      cell: (s) =>
        s.deliveryAssignee ? (
          <div className="text-xs">
            <div className="font-semibold">{s.deliveryAssignee.fullName}</div>
            <div className="flex items-center gap-1 pt-0.5">
              <StatusBadge value={s.deliveryAssignee.type} />
            </div>
          </div>
        ) : (
          "—"
        ),
    },
    {
      key: "expected",
      header: t("delivery.expectedCash"),
      cell: (s) => (
        <div>
          <Money minor={s.unpaidMinor ?? s.totalMinor} />
          {s.deliveryFeeMinor ? (
            <div className="text-[10px] text-muted-foreground">
              +{t("delivery.fee")}: <Money minor={s.deliveryFeeMinor} />
            </div>
          ) : null}
        </div>
      ),
    },
    {
      key: "deliveryStatus",
      header: t("delivery.status"),
      cell: (s) => (
        <div className="flex flex-col gap-1">
          <StatusBadge value={s.deliveryStatus || "preparing"} />
          {s.deliveryRiderShortageMinor ? (
            <span className="text-[10px] font-semibold text-red-600 dark:text-red-400">
              {t("delivery.riderShortage")}:{" "}
              <Money minor={s.deliveryRiderShortageMinor} />
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: "actions",
      header: t("app.actions"),
      align: "end",
      cell: (s) => {
        const isOpen =
          s.deliveryStatus &&
          !["completed", "cancelled", "failed"].includes(s.deliveryStatus);
        const nextAct = s.deliveryStatus
          ? NEXT_STATUS_ACTION[s.deliveryStatus]
          : undefined;
        return (
          <div className="flex flex-wrap justify-end gap-1.5">
            <AppButton
              size="sm"
              variant="ghost"
              onClick={() => onOpenDetail(s._id)}
              aria-label={t("sales.invoiceDetail")}
            >
              <FiEye className="size-3.5" />
            </AppButton>
            {isOpen && canManage && nextAct && (
              <AppButton
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => handleAdvanceStatus(s, nextAct.next)}
              >
                <FiTruck className="size-3.5" />
                {t(nextAct.labelKey)}
              </AppButton>
            )}
            {isOpen && canReconcile && (
              <AppButton
                size="sm"
                disabled={busy}
                onClick={() => openCollectModal(s)}
              >
                <FiDollarSign className="size-3.5" />
                {t("delivery.reconcileCash")}
              </AppButton>
            )}
            {isOpen && canCancel && (s.paidMinor ?? 0) === 0 && (
              <AppButton
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setCancelTarget(s);
                  setCancelStatus("cancelled");
                  setCancelReason("");
                }}
              >
                <FiXCircle className="size-3.5 text-destructive" />
              </AppButton>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4">
          <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
            {t("delivery.pendingCount")}
          </p>
          <p className="mt-1 text-2xl font-bold text-foreground">
            {summary.pendingCount}
          </p>
        </div>
        <div className="rounded-2xl border border-main-color/30 bg-main-color/5 p-4">
          <p className="text-xs font-semibold text-main-color">
            {t("delivery.pendingExpectedTotal")}
          </p>
          <p className="mt-1 text-2xl font-bold text-foreground">
            <Money minor={summary.pendingExpectedMinor} />
          </p>
        </div>
      </div>

      <CachedDataNotice
        isOfflineData={query.isOfflineData}
        isRefreshing={query.isRefreshing}
        onRefresh={() => void query.refetch({ force: true })}
      />

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r._id}
        loading={busy || query.isLoading}
        storageKey="sales-pending-deliveries"
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={search}
              onChange={(v) => {
                setPage(1);
                setSearch(v);
              }}
              placeholder={t("delivery.searchDeliveries")}
            />
            <FilterSelect
              value={statusFilter}
              onChange={(v) => {
                setPage(1);
                setStatusFilter(v);
              }}
              allLabel={t("app.all")}
              options={[
                { value: "preparing", label: t("status.preparing") },
                { value: "out_for_delivery", label: t("status.out_for_delivery") },
                {
                  value: "delivered_awaiting_collection",
                  label: t("status.delivered_awaiting_collection"),
                },
                {
                  value: "returned_awaiting_reconciliation",
                  label: t("status.returned_awaiting_reconciliation"),
                },
                { value: "completed", label: t("status.completed") },
                { value: "cancelled", label: t("status.cancelled") },
                { value: "failed", label: t("status.failed") },
              ]}
            />
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={includeSettled}
                onChange={(e) => {
                  setPage(1);
                  setIncludeSettled(e.target.checked);
                }}
              />
              {t("delivery.includeSettled")}
            </label>
          </div>
        }
      />

      <TablePagination meta={query.data?.meta} onPage={setPage} />

      {/* Cash Collection & Reconciliation Modal */}
      <Modal
        open={Boolean(collectTarget)}
        onClose={() => setCollectTarget(null)}
        title={`${t("delivery.reconcileCash")} — ${collectTarget?.invoiceNumber ?? ""}`}
      >
        {collectTarget && (
          <form onSubmit={submitCollection} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-muted/40 p-3 text-xs min-[400px]:grid-cols-2">
              <div>
                <p className="text-muted-foreground">{t("delivery.assignee")}</p>
                <p className="font-semibold">
                  {collectTarget.deliveryAssignee?.fullName || "—"}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">
                  {t("delivery.expectedCash")}
                </p>
                <p className="text-base font-bold text-foreground">
                  <Money minor={expectedMinor} />
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                  {t("delivery.collectedAmount")} *
                </label>
                <input
                  type="text"
                  dir="ltr"
                  inputMode="decimal"
                  required
                  value={collectedMajor}
                  onChange={(e) => setCollectedMajor(e.target.value)}
                  className="num h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                  {t("payment.methods")} *
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as PaymentMethod)
                  }
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                >
                  <option value="cash">{t("status.cash")}</option>
                  <option value="wallet">{t("status.wallet")}</option>
                  <option value="bank_transfer">
                    {t("status.bank_transfer")}
                  </option>
                  <option value="visa">{t("status.visa")}</option>
                </select>
              </div>
            </div>

            {paymentMethod !== "cash" && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                  {t("payment.referenceNumber")}
                </label>
                <input
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                />
              </div>
            )}

            {hasDiscrepancy && (
              <div className="space-y-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
                <div className="flex items-center justify-between text-xs font-bold text-amber-800 dark:text-amber-300">
                  <span>
                    {shortfallMinor > 0
                      ? t("delivery.shortfallDetected")
                      : t("delivery.excessDetected")}
                  </span>
                  <Money minor={shortfallMinor > 0 ? shortfallMinor : excessMinor} />
                </div>

                {shortfallMinor > 0 && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-foreground">
                      {t("delivery.shortfallAttribution")} *
                    </label>
                    <select
                      required
                      value={shortfallAttribution}
                      onChange={(e) =>
                        setShortfallAttribution(
                          e.target.value as
                            | "customer_unpaid"
                            | "rider_shortage"
                            | "",
                        )
                      }
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                    >
                      <option value="">{t("common.select")}</option>
                      <option
                        value="customer_unpaid"
                        disabled={!collectTarget.customerId}
                      >
                        {t("delivery.attrCustomerUnpaid")}
                        {!collectTarget.customerId
                          ? ` (${t("delivery.noCustomerLinked")})`
                          : ""}
                      </option>
                      <option value="rider_shortage">
                        {t("delivery.attrRiderShortage")}
                      </option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    {t("delivery.discrepancyReason")} *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={discrepancyReason}
                    onChange={(e) => setDiscrepancyReason(e.target.value)}
                    placeholder={t("delivery.discrepancyReasonPlaceholder")}
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <FiUpload className="size-3.5" />
                {t("delivery.receiptAttachment")} ({t("common.optional")})
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("common.notes")}
              </label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <AppButton
                type="button"
                variant="ghost"
                onClick={() => setCollectTarget(null)}
              >
                {t("common.cancel")}
              </AppButton>
              <AppButton type="submit" loading={busy}>
                <FiCheckCircle className="size-4" />
                {t("delivery.confirmReconciliation")}
              </AppButton>
            </div>
          </form>
        )}
      </Modal>

      {/* Cancel / Fail Delivery Modal */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title={`${t("delivery.cancelDelivery")} — ${cancelTarget?.invoiceNumber ?? ""}`}
      >
        {cancelTarget && (
          <form onSubmit={submitCancel} className="space-y-4">
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
              {t("delivery.cancelStockRestoreNotice")}
            </p>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("delivery.cancelOutcome")}
              </label>
              <select
                value={cancelStatus}
                onChange={(e) =>
                  setCancelStatus(e.target.value as "cancelled" | "failed")
                }
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="cancelled">{t("status.cancelled")}</option>
                <option value="failed">{t("status.failed")}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("return.reason")} *
              </label>
              <textarea
                rows={3}
                required
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder={t("delivery.cancelReasonPlaceholder")}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <AppButton
                type="button"
                variant="ghost"
                onClick={() => setCancelTarget(null)}
              >
                {t("common.cancel")}
              </AppButton>
              <AppButton type="submit" variant="destructive" loading={busy}>
                {t("delivery.confirmCancel")}
              </AppButton>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
