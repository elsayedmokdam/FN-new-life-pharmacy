"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiClock,
  FiDollarSign,
  FiExternalLink,
  FiEye,
  FiRotateCcw,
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
import UnconfirmedTransactionAlert from "@/components/network/UnconfirmedTransactionAlert";
import { useT } from "@/i18n/LocaleProvider";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import { useSingleFlight } from "@/hooks/useSingleFlight";
import { useTransactionGuard } from "@/hooks/useTransactionGuard";
import { invalidateAfterMutation } from "@/lib/cacheInvalidation";
import { formatDateTime } from "@/lib/format";
import { makeIdempotencyKey } from "@/lib/idempotency";
import { minorToInput, parseMinor } from "@/lib/money";
import { useAppSelector } from "@/redux/store/hooks";
import {
  dispatchDeliveryAction,
  failOrReturnDeliveryAction,
  listAssignableDeliveryPersonnelAction,
  listPendingDeliveriesAction,
  reconcileDeliveryCollectionAction,
  reverseDeliveryCollectionAction,
  updateDeliveryStatusAction,
} from "@/services/actions/delivery.action";
import { getSaleAction } from "@/services/actions/sales.action";
import { isConnectivityError } from "@/services/utils/httpError";
import { notify } from "@/services/utils/helpers/alerts";
import { safeAction } from "@/services/utils/safeAction";
import type {
  DeliveryCollectionRecord,
  DeliveryPerson,
  PendingDeliveriesResponse,
} from "@/services/types/delivery_interface";
import type {
  DeliveryCollectionStatus,
  DeliveryStatus,
  PaymentMethod,
} from "@/services/types/enums";
import type { SaleInvoice } from "@/services/types/sale_interface";

const toDateTimeLocalValue = (date = new Date()) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const normalizeDisplayDeliveryStatus = (
  status?: DeliveryStatus | null,
): string => {
  if (!status) return "preparing";
  if (
    status === "delivered_awaiting_collection" ||
    status === "returned_awaiting_reconciliation" ||
    status === "completed"
  ) {
    return "delivered";
  }
  return status;
};

const deriveCollectionStatus = (s: SaleInvoice): DeliveryCollectionStatus => {
  if (s.collectionStatus) return s.collectionStatus;
  if ((s.deliveryRiderShortageMinor ?? 0) > 0) return "reconciliation_required";
  const remaining = Math.max(
    0,
    s.unpaidMinor ?? s.totalMinor - (s.paidMinor ?? 0),
  );
  if (remaining === 0) return "fully_collected";
  if ((s.paidMinor ?? 0) > 0) return "partially_collected";
  return "pending_collection";
};

export default function PendingDeliveriesPanel({
  onOpenDetail,
  initialData,
  initialBranchId,
}: {
  onOpenDetail?: (saleId: string) => void;
  initialData?: PendingDeliveriesResponse;
  initialBranchId?: string;
}) {
  const { t, locale } = useT();
  const profile = useAppSelector((s) => s.user.profile);
  const branches = useAppSelector((s) => s.user.branches);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);

  const isOwner = profile?.role === "owner";
  const canManage =
    isOwner || profile?.permissions?.canManageDeliveryInvoices !== false;
  const canReconcile =
    isOwner || Boolean(profile?.permissions?.canReconcileDeliveryCash);
  const canReturn =
    isOwner ||
    Boolean(profile?.permissions?.canProcessReturns) ||
    Boolean(profile?.permissions?.canCancelDeliveryInvoices);

  // Filters
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const globalBranch = selectedBranchId || initialBranchId || "";
  const [branchOverride, setBranchOverride] = useState<{
    scope: string;
    value: string;
  } | null>(null);
  const branchFilter =
    branchOverride && branchOverride.scope === globalBranch
      ? branchOverride.value
      : globalBranch;
  const setBranchFilter = (value: string) =>
    setBranchOverride({ scope: globalBranch, value });
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [deliveryStatusFilter, setDeliveryStatusFilter] = useState("");
  const [collectionStatusFilter, setCollectionStatusFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [includeSettled, setIncludeSettled] = useState(false);

  const [couriers, setCouriers] = useState<DeliveryPerson[]>([]);
  const [busy, startTransition] = useTransition();
  const singleFlight = useSingleFlight();
  const collectTxGuard = useTransactionGuard("delivery_collection");

  // Reconciliation Modal state
  const [collectTarget, setCollectTarget] = useState<SaleInvoice | null>(null);
  const [collectedMajor, setCollectedMajor] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [collectedAtLocal, setCollectedAtLocal] = useState(() =>
    toDateTimeLocalValue(),
  );
  const [referenceNumber, setReferenceNumber] = useState("");
  const [shortfallResolution, setShortfallResolution] = useState<
    "keep_pending" | "customer_unpaid" | "rider_shortage"
  >("keep_pending");
  const [discrepancyReason, setDiscrepancyReason] = useState("");
  const [ownerApproverEmail, setOwnerApproverEmail] = useState("");
  const [ownerApproverPassword, setOwnerApproverPassword] = useState("");
  const [notes, setNotes] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const idempotencyRef = useRef<string>(makeIdempotencyKey("dcol"));

  // History & Reversal Modal state
  const [historyTarget, setHistoryTarget] = useState<SaleInvoice | null>(null);
  const [reverseTarget, setReverseTarget] = useState<{
    sale: SaleInvoice;
    collection: DeliveryCollectionRecord;
  } | null>(null);
  const [reverseReason, setReverseReason] = useState("");

  // Failed / Refused Delivery Return Modal state
  const [failTarget, setFailTarget] = useState<SaleInvoice | null>(null);
  const [failFullSale, setFailFullSale] = useState<SaleInvoice | null>(null);
  const [failLoadingItems, setFailLoadingItems] = useState(false);
  const [failOutcome, setFailOutcome] = useState<"failed" | "returned">("failed");
  const [failReason, setFailReason] = useState("");
  const [failReturnAll, setFailReturnAll] = useState(true);
  const [failItemQtys, setFailItemQtys] = useState<Record<string, number>>({});
  const [failRefundMethod, setFailRefundMethod] =
    useState<PaymentMethod>("cash");
  const failIdempotencyRef = useRef<string>(makeIdempotencyKey("dret"));

  useEffect(() => {
    listAssignableDeliveryPersonnelAction({
      branchId: branchFilter || undefined,
    }).then((res) => {
      if (res.ok) setCouriers(res.data.data ?? []);
    });
  }, [branchFilter]);

  const query = useCachedQuery<PendingDeliveriesResponse>({
    domain: "sales:deliveries",
    params: {
      page,
      search: search || undefined,
      branchId: branchFilter || undefined,
      deliveryAssigneeId: assigneeFilter || undefined,
      deliveryStatus: deliveryStatusFilter || undefined,
      collectionStatus: collectionStatusFilter || undefined,
      from: fromDate || undefined,
      to: toDate || undefined,
      includeSettled,
    },
    tags: ["deliveries", "sales"],
    staleTimeMs: 0,
    revalidateOnMount: true,
    initialData,
    fetcher: async () => {
      const res = await listPendingDeliveriesAction({
        page,
        limit: 25,
        search: search || undefined,
        branchId: branchFilter || undefined,
        deliveryAssigneeId: assigneeFilter || undefined,
        deliveryStatus: deliveryStatusFilter || undefined,
        collectionStatus: collectionStatusFilter || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
        includeSettled,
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
    pendingCollectedMinor: 0,
    reconciliationRequiredCount: 0,
  };

  const runTransition = (fn: () => Promise<void>) =>
    new Promise<void>((resolve) => {
      startTransition(async () => {
        try {
          await fn();
        } finally {
          resolve();
        }
      });
    });

  const handleDispatch = (sale: SaleInvoice) => {
    void singleFlight.run(`dispatch:${sale._id}`, () =>
      runTransition(async () => {
        const res = await safeAction(() => dispatchDeliveryAction(sale._id, {}));
        if (!res.ok) return notify.apiError(res.error);
        invalidateAfterMutation("delivery_mutated");
        query.refetch({ force: true });
        notify.success(t("delivery.dispatchedSuccess"));
      }),
    );
  };

  const handleMarkDelivered = (sale: SaleInvoice) => {
    void singleFlight.run(`deliver:${sale._id}`, () =>
      runTransition(async () => {
        const res = await safeAction(() =>
          updateDeliveryStatusAction(sale._id, { deliveryStatus: "delivered" }),
        );
        if (!res.ok) return notify.apiError(res.error);
        invalidateAfterMutation("delivery_mutated");
        query.refetch({ force: true });
        notify.success(t("delivery.deliveredStillPendingHint"));
      }),
    );
  };

  const openCollectModal = (sale: SaleInvoice) => {
    const remaining = Math.max(
      0,
      sale.unpaidMinor ?? sale.totalMinor - (sale.paidMinor ?? 0),
    );
    setCollectTarget(sale);
    setCollectedMajor(minorToInput(remaining));
    setPaymentMethod("cash");
    setCollectedAtLocal(toDateTimeLocalValue());
    setReferenceNumber("");
    setShortfallResolution("keep_pending");
    setDiscrepancyReason("");
    setOwnerApproverEmail("");
    setOwnerApproverPassword("");
    setNotes("");
    setReceiptFile(null);
    collectTxGuard.clearUnconfirmed();
    idempotencyRef.current = makeIdempotencyKey("dcol");
  };

  const openFailModal = async (sale: SaleInvoice) => {
    setFailTarget(sale);
    setFailFullSale(null);
    setFailOutcome("failed");
    setFailReason("");
    setFailReturnAll(true);
    setFailItemQtys({});
    setFailRefundMethod(
      (sale.payments?.[0]?.paymentMethod as PaymentMethod) || "cash",
    );
    failIdempotencyRef.current = makeIdempotencyKey("dret");
    setFailLoadingItems(true);
    const res = await safeAction(() => getSaleAction(sale._id));
    setFailLoadingItems(false);
    if (res.ok) {
      const full = res.data.data;
      setFailFullSale(full);
      const defaults: Record<string, number> = {};
      for (const it of full.items ?? []) {
        const rem =
          it.remainingReturnable ?? Math.max(0, it.quantity - it.returnedQuantity);
        if (rem > 0) defaults[it._id] = rem;
      }
      setFailItemQtys(defaults);
    }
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
    if (collectTxGuard.isUnconfirmed) {
      return notify.error(t("network.verifyBeforeRetry"));
    }
    if (hasDiscrepancy && discrepancyReason.trim().length < 3) {
      return notify.error(t("delivery.discrepancyReasonRequired"));
    }
    if (
      shortfallMinor > 0 &&
      shortfallResolution === "customer_unpaid" &&
      !collectTarget.customerId
    ) {
      return notify.error(t("delivery.customerRequiredForUnpaid"));
    }
    if (
      excessMinor > 0 &&
      !isOwner &&
      (!ownerApproverEmail.trim() || !ownerApproverPassword)
    ) {
      return notify.error(t("delivery.ownerApprovalRequired"));
    }

    const collectedAtIso = collectedAtLocal
      ? new Date(collectedAtLocal).toISOString()
      : new Date().toISOString();

    void singleFlight.run(`collect:${collectTarget._id}`, () =>
      runTransition(async () => {
        let payload:
          | FormData
          | Parameters<typeof reconcileDeliveryCollectionAction>[1];

        if (receiptFile) {
          const fd = new FormData();
          fd.append("collectedAmountMinor", String(parsedCollectedMinor));
          fd.append("paymentMethod", paymentMethod);
          fd.append("collectedAt", collectedAtIso);
          if (referenceNumber.trim()) {
            fd.append("referenceNumber", referenceNumber.trim());
          }
          if (shortfallMinor > 0) {
            fd.append("shortfallResolution", shortfallResolution);
          }
          if (hasDiscrepancy && discrepancyReason.trim()) {
            fd.append("discrepancyReason", discrepancyReason.trim());
          }
          if (excessMinor > 0 && !isOwner) {
            fd.append("ownerApproverEmail", ownerApproverEmail.trim());
            fd.append("ownerApproverPassword", ownerApproverPassword);
          }
          if (notes.trim()) fd.append("notes", notes.trim());
          fd.append("idempotencyKey", idempotencyRef.current);
          fd.append("receipt", receiptFile);
          payload = fd;
        } else {
          payload = {
            collectedAmountMinor: parsedCollectedMinor,
            paymentMethod,
            collectedAt: collectedAtIso,
            referenceNumber: referenceNumber.trim() || undefined,
            shortfallResolution: shortfallMinor > 0 ? shortfallResolution : null,
            discrepancyReason: hasDiscrepancy
              ? discrepancyReason.trim()
              : undefined,
            ...(excessMinor > 0 && !isOwner
              ? {
                  ownerApprover: {
                    email: ownerApproverEmail.trim(),
                    password: ownerApproverPassword,
                  },
                }
              : {}),
            notes: notes.trim() || undefined,
            idempotencyKey: idempotencyRef.current,
          };
        }

        const res = await safeAction(() =>
          reconcileDeliveryCollectionAction(collectTarget._id, payload),
        );
        if (!res.ok) {
          if (isConnectivityError(res.error)) {
            collectTxGuard.markUnconfirmed(idempotencyRef.current);
          }
          return notify.apiError(res.error);
        }
        collectTxGuard.clearUnconfirmed();
        invalidateAfterMutation("delivery_mutated");
        query.refetch({ force: true });
        setCollectTarget(null);
        notify.success(t("delivery.collectionReconciled"));
      }),
    );
  };

  const submitReverse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reverseTarget) return;
    if (reverseReason.trim().length < 3) {
      return notify.error(t("delivery.discrepancyReasonRequired"));
    }
    const stableReverseKey = `drev:${reverseTarget.collection._id}`;
    void singleFlight.run(`reverse:${reverseTarget.collection._id}`, () =>
      runTransition(async () => {
        const res = await safeAction(() =>
          reverseDeliveryCollectionAction(
            reverseTarget.sale._id,
            reverseTarget.collection._id,
            {
              reason: reverseReason.trim(),
              idempotencyKey: stableReverseKey,
            },
          ),
        );
        if (!res.ok) return notify.apiError(res.error);
        invalidateAfterMutation("delivery_mutated");
        query.refetch({ force: true });
        setReverseTarget(null);
        setHistoryTarget(null);
        setReverseReason("");
        notify.success(t("delivery.collectionReversed"));
      }),
    );
  };

  const submitFailReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!failTarget) return;
    if (failReason.trim().length < 3) {
      return notify.error(t("delivery.cancelReasonRequired"));
    }

    const selectedItems =
      !failReturnAll && failFullSale?.items?.length
        ? failFullSale.items
            .map((it) => {
              const q = Math.max(0, Math.trunc(failItemQtys[it._id] ?? 0));
              if (q <= 0) return null;
              return { salesInvoiceItemId: it._id, quantity: q };
            })
            .filter(Boolean) as Array<{
            salesInvoiceItemId: string;
            quantity: number;
          }>
        : undefined;

    if (!failReturnAll && (!selectedItems || selectedItems.length === 0)) {
      return notify.error(t("return.selectItems"));
    }

    void singleFlight.run(`fail:${failTarget._id}`, () =>
      runTransition(async () => {
        const res = await safeAction(() =>
          failOrReturnDeliveryAction(failTarget._id, {
            outcome: failOutcome,
            reason: failReason.trim(),
            items: selectedItems,
            refundPaymentMethod: failRefundMethod,
            idempotencyKey: failIdempotencyRef.current,
          }),
        );
        if (!res.ok) return notify.apiError(res.error);
        invalidateAfterMutation("delivery_mutated");
        query.refetch({ force: true });
        setFailTarget(null);
        setFailFullSale(null);
        setFailReason("");
        notify.success(t("delivery.failReturnSuccess"));
      }),
    );
  };

  const columns: Column<SaleInvoice>[] = [
    {
      key: "invoiceNumber",
      header: t("purchase.invoiceNumber"),
      cell: (s) => (
        <div>
          <span className="font-mono font-semibold text-foreground">
            {s.invoiceNumber}
          </span>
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
            {s.customer?.name || "—"}
          </div>
          <div className="font-mono text-[11px] text-muted-foreground" dir="ltr">
            {s.deliveryPhone || s.customer?.phone || "—"}
          </div>
          {s.deliveryAddress && (
            <div className="max-w-[180px] truncate text-[11px] text-muted-foreground">
              {s.deliveryAddress}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "branch",
      header: t("nav.branches"),
      cell: (s) => (
        <span className="text-xs font-medium text-foreground">
          {s.branch?.name || "—"}
        </span>
      ),
    },
    {
      key: "assignee",
      header: t("delivery.assignee"),
      cell: (s) =>
        s.deliveryAssignee ? (
          <div className="text-xs">
            <div className="font-semibold text-foreground">
              {s.deliveryAssignee.fullName}
            </div>
            {s.deliveryAssignee.companyName && (
              <div className="text-[11px] text-muted-foreground">
                {s.deliveryAssignee.companyName}
              </div>
            )}
            <div className="pt-0.5">
              <StatusBadge value={s.deliveryAssignee.type} />
            </div>
          </div>
        ) : (
          "—"
        ),
    },
    {
      key: "invoiceTotal",
      header: t("delivery.invoiceTotal"),
      align: "end",
      cell: (s) => (
        <div className="text-end text-xs">
          <Money minor={s.totalMinor} />
          {s.deliveryFeeMinor ? (
            <div className="text-[10px] text-muted-foreground">
              +{t("delivery.fee")}: <Money minor={s.deliveryFeeMinor} />
            </div>
          ) : null}
        </div>
      ),
    },
    {
      key: "collected",
      header: t("delivery.amountCollected"),
      align: "end",
      cell: (s) => (
        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          <Money minor={s.paidMinor ?? 0} />
        </span>
      ),
    },
    {
      key: "remaining",
      header: t("delivery.remainingAmount"),
      align: "end",
      cell: (s) => {
        const rem = Math.max(
          0,
          s.unpaidMinor ?? s.totalMinor - (s.paidMinor ?? 0),
        );
        return (
          <span
            className={`text-xs font-bold ${rem > 0 ? "text-amber-700 dark:text-amber-300" : "text-muted-foreground"}`}
          >
            <Money minor={rem} />
          </span>
        );
      },
    },
    {
      key: "deliveryStatus",
      header: t("delivery.status"),
      cell: (s) => (
        <StatusBadge value={normalizeDisplayDeliveryStatus(s.deliveryStatus)} />
      ),
    },
    {
      key: "collectionStatus",
      header: t("delivery.collectionStatus"),
      cell: (s) => {
        const cStatus = deriveCollectionStatus(s);
        return (
          <div className="flex flex-col gap-1">
            <StatusBadge value={cStatus} />
            {s.deliveryRiderShortageMinor ? (
              <span className="text-[10px] font-semibold text-red-600 dark:text-red-400">
                {t("delivery.riderShortage")}:{" "}
                <Money minor={s.deliveryRiderShortageMinor} />
              </span>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "actions",
      header: t("app.actions"),
      align: "end",
      cell: (s) => {
        const cStatus = deriveCollectionStatus(s);
        const dStatus = normalizeDisplayDeliveryStatus(s.deliveryStatus);
        const remaining = Math.max(
          0,
          s.unpaidMinor ?? s.totalMinor - (s.paidMinor ?? 0),
        );
        const canCollectNow =
          canReconcile &&
          cStatus !== "fully_collected" &&
          remaining > 0 &&
          dStatus !== "returned" &&
          dStatus !== "cancelled";
        const canFailNow =
          canReturn &&
          dStatus !== "returned" &&
          dStatus !== "cancelled";

        return (
          <div className="flex flex-wrap justify-end gap-1">
            {onOpenDetail && (
              <AppButton
                size="sm"
                variant="ghost"
                onClick={() => onOpenDetail(s._id)}
                aria-label={t("sales.invoiceDetail")}
                title={t("sales.invoiceDetail")}
              >
                <FiEye className="size-3.5" />
              </AppButton>
            )}
            <AppButton
              size="sm"
              variant="ghost"
              onClick={() => setHistoryTarget(s)}
              aria-label={t("delivery.reconciliationHistory")}
              title={t("delivery.reconciliationHistory")}
            >
              <FiClock className="size-3.5" />
            </AppButton>
            {canManage && dStatus === "preparing" && (
              <AppButton
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => handleDispatch(s)}
              >
                <FiTruck className="size-3.5" />
                {t("delivery.dispatchOrder")}
              </AppButton>
            )}
            {canManage && dStatus === "out_for_delivery" && (
              <AppButton
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => handleMarkDelivered(s)}
              >
                <FiCheckCircle className="size-3.5" />
                {t("delivery.markDelivered")}
              </AppButton>
            )}
            {canCollectNow && (
              <AppButton
                size="sm"
                disabled={busy}
                onClick={() => openCollectModal(s)}
              >
                <FiDollarSign className="size-3.5" />
                {t("delivery.reconcileCash")}
              </AppButton>
            )}
            {canFailNow && (
              <AppButton
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => void openFailModal(s)}
                aria-label={t("delivery.failOrReturnAction")}
                title={t("delivery.failOrReturnAction")}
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
      {/* KPI Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            {t("delivery.totalCollectedKpi")}
          </p>
          <p className="mt-1 text-2xl font-bold text-foreground">
            <Money minor={summary.pendingCollectedMinor ?? 0} />
          </p>
        </div>
        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-4">
          <p className="text-xs font-semibold text-red-700 dark:text-red-300">
            {t("delivery.reconciliationRequiredCount")}
          </p>
          <p className="mt-1 text-2xl font-bold text-foreground">
            {summary.reconciliationRequiredCount ?? 0}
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
        storageKey="pending-delivery-invoices-v2"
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
            {branches.length > 1 && (
              <FilterSelect
                value={branchFilter}
                onChange={(v) => {
                  setPage(1);
                  setBranchFilter(v);
                }}
                allLabel={t("app.allBranches")}
                options={branches.map((b) => ({
                  value: b._id,
                  label: b.name,
                }))}
              />
            )}
            <FilterSelect
              value={assigneeFilter}
              onChange={(v) => {
                setPage(1);
                setAssigneeFilter(v);
              }}
              allLabel={t("delivery.allCouriers")}
              options={couriers.map((c) => ({
                value: c._id,
                label: c.companyName
                  ? `${c.fullName} (${c.companyName})`
                  : c.fullName,
              }))}
            />
            <FilterSelect
              value={deliveryStatusFilter}
              onChange={(v) => {
                setPage(1);
                setDeliveryStatusFilter(v);
              }}
              allLabel={t("delivery.allDeliveryStatuses")}
              options={[
                { value: "preparing", label: t("status.preparing") },
                {
                  value: "out_for_delivery",
                  label: t("status.out_for_delivery"),
                },
                { value: "delivered", label: t("status.delivered") },
                { value: "failed", label: t("status.failed") },
                {
                  value: "partially_returned",
                  label: t("status.partially_returned"),
                },
                { value: "returned", label: t("status.returned") },
              ]}
            />
            <FilterSelect
              value={collectionStatusFilter}
              onChange={(v) => {
                setPage(1);
                setCollectionStatusFilter(v);
              }}
              allLabel={t("delivery.allCollectionStatuses")}
              options={[
                {
                  value: "pending_collection",
                  label: t("status.pending_collection"),
                },
                {
                  value: "partially_collected",
                  label: t("status.partially_collected"),
                },
                {
                  value: "reconciliation_required",
                  label: t("status.reconciliation_required"),
                },
                {
                  value: "fully_collected",
                  label: t("status.fully_collected"),
                },
              ]}
            />
            <input
              type="date"
              aria-label={t("report.from")}
              value={fromDate}
              onChange={(e) => {
                setPage(1);
                setFromDate(e.target.value);
              }}
              className="h-9 rounded-xl border border-input bg-background px-2.5 text-xs"
            />
            <input
              type="date"
              aria-label={t("report.to")}
              value={toDate}
              onChange={(e) => {
                setPage(1);
                setToDate(e.target.value);
              }}
              className="h-9 rounded-xl border border-input bg-background px-2.5 text-xs"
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

      {/* Courier Collection & Reconciliation Modal */}
      <Modal
        open={Boolean(collectTarget)}
        onClose={() => setCollectTarget(null)}
        title={`${t("delivery.reconcileCash")} — ${collectTarget?.invoiceNumber ?? ""}`}
      >
        {collectTarget && (
          <form onSubmit={submitCollection} className="space-y-4">
            {collectTxGuard.isUnconfirmed && (
              <UnconfirmedTransactionAlert
                verifying={collectTxGuard.verifying}
                onVerify={() =>
                  void collectTxGuard.verify({
                    onAlreadyCompleted: () => {
                      invalidateAfterMutation("delivery_mutated");
                      query.refetch({ force: true });
                      setCollectTarget(null);
                    },
                  })
                }
              />
            )}

            <div className="grid grid-cols-1 gap-2 rounded-xl border border-border bg-muted/40 p-3 text-xs sm:grid-cols-3">
              <div>
                <p className="text-muted-foreground">
                  {t("delivery.invoiceTotal")}
                </p>
                <p className="font-bold text-foreground">
                  <Money minor={collectTarget.totalMinor} />
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">
                  {t("delivery.amountCollected")}
                </p>
                <p className="font-bold text-emerald-700 dark:text-emerald-400">
                  <Money minor={collectTarget.paidMinor ?? 0} />
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">
                  {t("delivery.remainingAmount")}
                </p>
                <p className="text-base font-bold text-amber-700 dark:text-amber-300">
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
                  data-testid="collect-amount-input"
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
                  data-testid="collect-method-select"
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

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                  {t("delivery.collectionDateTime")}
                </label>
                <input
                  type="datetime-local"
                  dir="ltr"
                  value={collectedAtLocal}
                  onChange={(e) => setCollectedAtLocal(e.target.value)}
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs"
                />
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
            </div>

            {hasDiscrepancy && (
              <div className="space-y-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
                <div className="flex items-center justify-between text-xs font-bold text-amber-800 dark:text-amber-300">
                  <span className="flex items-center gap-1.5">
                    <FiAlertTriangle className="size-4" />
                    {shortfallMinor > 0
                      ? t("delivery.shortfallDetected")
                      : t("delivery.excessDetected")}
                  </span>
                  <Money
                    minor={shortfallMinor > 0 ? shortfallMinor : excessMinor}
                  />
                </div>

                {shortfallMinor > 0 && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-foreground">
                      {t("delivery.partialAction")} *
                    </label>
                    <select
                      data-testid="shortfall-resolution-select"
                      value={shortfallResolution}
                      onChange={(e) =>
                        setShortfallResolution(
                          e.target.value as
                            | "keep_pending"
                            | "customer_unpaid"
                            | "rider_shortage",
                        )
                      }
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                    >
                      <option value="keep_pending">
                        {t("delivery.keepPendingOption")}
                      </option>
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

                {excessMinor > 0 && (
                  <div className="space-y-2 rounded-lg border border-red-500/30 bg-red-500/5 p-2.5 text-xs">
                    <p className="font-semibold text-red-700 dark:text-red-300">
                      {t("delivery.overCollectionOwnerNotice")}
                    </p>
                    {!isOwner && (
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input
                          type="email"
                          required
                          placeholder={t("delivery.ownerEmail")}
                          value={ownerApproverEmail}
                          onChange={(e) => setOwnerApproverEmail(e.target.value)}
                          className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs"
                        />
                        <input
                          type="password"
                          required
                          placeholder={t("delivery.ownerPassword")}
                          value={ownerApproverPassword}
                          onChange={(e) =>
                            setOwnerApproverPassword(e.target.value)
                          }
                          className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs"
                        />
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    {t("delivery.discrepancyReason")} *
                  </label>
                  <textarea
                    rows={2}
                    required
                    data-testid="discrepancy-reason-input"
                    value={discrepancyReason}
                    onChange={(e) => setDiscrepancyReason(e.target.value)}
                    placeholder={
                      shortfallMinor > 0 &&
                      shortfallResolution === "keep_pending"
                        ? t("delivery.partialReasonPlaceholder")
                        : t("delivery.discrepancyReasonPlaceholder")
                    }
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
              <AppButton
                type="submit"
                loading={busy}
                data-testid="confirm-reconciliation-btn"
              >
                <FiCheckCircle className="size-4" />
                {t("delivery.confirmReconciliation")}
              </AppButton>
            </div>
          </form>
        )}
      </Modal>

      {/* Reconciliation History, Audit Timeline & Reversal Modal */}
      <Modal
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title={`${t("delivery.reconciliationHistory")} — ${historyTarget?.invoiceNumber ?? ""}`}
        size="lg"
      >
        {historyTarget && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-border bg-muted/40 p-3 text-xs">
              <div>
                <p className="text-muted-foreground">
                  {t("delivery.invoiceTotal")}
                </p>
                <p className="font-bold">
                  <Money minor={historyTarget.totalMinor} />
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">
                  {t("delivery.amountCollected")}
                </p>
                <p className="font-bold text-emerald-700 dark:text-emerald-400">
                  <Money minor={historyTarget.paidMinor ?? 0} />
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">
                  {t("delivery.remainingAmount")}
                </p>
                <p className="font-bold text-amber-700 dark:text-amber-300">
                  <Money minor={historyTarget.unpaidMinor ?? 0} />
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold text-foreground">
                {t("delivery.reconciliationHistory")}
              </h4>
              {(historyTarget.deliveryCollections ?? []).length === 0 ? (
                <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                  {t("delivery.noCollectionsYet")}
                </p>
              ) : (
                <div className="space-y-2">
                  {(historyTarget.deliveryCollections ?? []).map((col) => {
                    const isReversal = col.entryType === "reversal";
                    const canReverseThis =
                      isOwner && !isReversal && !col.isReversed;
                    return (
                      <div
                        key={col._id}
                        className="rounded-xl border border-border bg-card p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge
                              value={isReversal ? "reversal" : "collection"}
                            />
                            <StatusBadge value={col.paymentMethod} />
                            <span className="font-bold text-foreground">
                              {isReversal ? "-" : "+"}
                              <Money minor={col.collectedAmountMinor} />
                            </span>
                            {col.isReversed && (
                              <StatusBadge value="reversed" />
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {col.receiptFileId && (
                              <a
                                href={`/api/files/${col.receiptFileId}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-main-color hover:underline"
                              >
                                <FiExternalLink className="size-3" />
                                {t("delivery.viewReceipt")}
                              </a>
                            )}
                            {canReverseThis && (
                              <AppButton
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setReverseTarget({
                                    sale: historyTarget,
                                    collection: col,
                                  });
                                  setReverseReason("");
                                }}
                              >
                                <FiRotateCcw className="size-3.5 text-destructive" />
                                {t("delivery.reverseCollection")}
                              </AppButton>
                            )}
                          </div>
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                          <span>
                            {formatDateTime(
                              col.collectedAt ?? col.reconciledAt,
                              locale,
                            )}
                          </span>
                          {typeof col.reconciledBy === "object" &&
                            col.reconciledBy?.fullName && (
                              <span>{col.reconciledBy.fullName}</span>
                            )}
                          {col.referenceNumber && (
                            <span className="font-mono">
                              Ref: {col.referenceNumber}
                            </span>
                          )}
                          {typeof col.remainingAfterMinor === "number" && (
                            <span>
                              {t("delivery.remainingAmount")}:{" "}
                              <Money minor={col.remainingAfterMinor} />
                            </span>
                          )}
                        </div>
                        {(col.discrepancyReason || col.notes) && (
                          <p className="mt-1 text-[11px] text-foreground">
                            {col.discrepancyReason || col.notes}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {(historyTarget.deliveryTimeline ?? []).length > 0 && (
              <div className="space-y-1.5 border-t border-border pt-3">
                <h4 className="text-xs font-bold text-foreground">
                  {t("delivery.timelineTitle")}
                </h4>
                <div className="space-y-1.5">
                  {(historyTarget.deliveryTimeline ?? []).map((ev, idx) => (
                    <div
                      key={idx}
                      className="flex items-start justify-between gap-2 rounded-lg bg-muted/40 px-2.5 py-1.5 text-[11px]"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge value={ev.status} />
                        {ev.note && (
                          <span className="text-foreground">{ev.note}</span>
                        )}
                      </div>
                      <span className="shrink-0 text-muted-foreground">
                        {formatDateTime(ev.at, locale)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Audited Reversal Modal (Owner only) */}
      <Modal
        open={Boolean(reverseTarget)}
        onClose={() => setReverseTarget(null)}
        title={t("delivery.reverseCollectionTitle")}
      >
        {reverseTarget && (
          <form onSubmit={submitReverse} className="space-y-4">
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
              {t("delivery.reverseCollectionNotice")}
            </p>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("return.reason")} *
              </label>
              <textarea
                rows={3}
                required
                value={reverseReason}
                onChange={(e) => setReverseReason(e.target.value)}
                placeholder={t("delivery.reverseReasonPlaceholder")}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <AppButton
                type="button"
                variant="ghost"
                onClick={() => setReverseTarget(null)}
              >
                {t("common.cancel")}
              </AppButton>
              <AppButton type="submit" variant="destructive" loading={busy}>
                <FiRotateCcw className="size-4" />
                {t("delivery.reverseCollection")}
              </AppButton>
            </div>
          </form>
        )}
      </Modal>

      {/* Failed / Refused Delivery -> Quarantined Return Modal */}
      <Modal
        open={Boolean(failTarget)}
        onClose={() => setFailTarget(null)}
        title={`${t("delivery.failOrReturnTitle")} — ${failTarget?.invoiceNumber ?? ""}`}
      >
        {failTarget && (
          <form onSubmit={submitFailReturn} className="space-y-4">
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
              {t("delivery.failOrReturnQuarantineNotice")}
            </p>

            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("delivery.cancelOutcome")}
              </label>
              <select
                value={failOutcome}
                onChange={(e) =>
                  setFailOutcome(e.target.value as "failed" | "returned")
                }
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="failed">{t("delivery.failOutcomeFailed")}</option>
                <option value="returned">
                  {t("delivery.failOutcomeReturned")}
                </option>
              </select>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
              <input
                type="checkbox"
                checked={failReturnAll}
                onChange={(e) => setFailReturnAll(e.target.checked)}
              />
              <span>{t("delivery.fullReturnAllItems")}</span>
            </label>

            {!failReturnAll && (
              <div className="space-y-2 rounded-xl border border-border p-3">
                <p className="text-xs font-semibold text-muted-foreground">
                  {t("delivery.selectItemsToReturn")}
                </p>
                {failLoadingItems ? (
                  <p className="text-xs text-muted-foreground">
                    {t("app.loading")}
                  </p>
                ) : (
                  (failFullSale?.items ?? []).map((it) => {
                    const maxQty =
                      it.remainingReturnable ??
                      Math.max(0, it.quantity - it.returnedQuantity);
                    if (maxQty <= 0) return null;
                    return (
                      <div
                        key={it._id}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="truncate font-medium">
                          {it.medicineName} (max {maxQty})
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={maxQty}
                          value={failItemQtys[it._id] ?? 0}
                          onChange={(e) =>
                            setFailItemQtys((prev) => ({
                              ...prev,
                              [it._id]: Math.min(
                                maxQty,
                                Math.max(0, Number(e.target.value) || 0),
                              ),
                            }))
                          }
                          className="h-8 w-20 rounded-lg border border-input bg-background px-2 text-center text-xs"
                        />
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {(failTarget.paidMinor ?? 0) > 0 && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                  {t("payment.methods")}
                </label>
                <select
                  value={failRefundMethod}
                  onChange={(e) =>
                    setFailRefundMethod(e.target.value as PaymentMethod)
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
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("return.reason")} *
              </label>
              <textarea
                rows={3}
                required
                data-testid="fail-delivery-reason-input"
                value={failReason}
                onChange={(e) => setFailReason(e.target.value)}
                placeholder={t("delivery.cancelReasonPlaceholder")}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2">
              <AppButton
                type="button"
                variant="ghost"
                onClick={() => setFailTarget(null)}
              >
                {t("common.cancel")}
              </AppButton>
              <AppButton
                type="submit"
                variant="destructive"
                loading={busy}
                data-testid="confirm-fail-return-btn"
              >
                {t("delivery.failOrReturnAction")}
              </AppButton>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
