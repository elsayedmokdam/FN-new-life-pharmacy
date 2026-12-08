"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import {
  FiCheckCircle,
  FiDownload,
  FiEye,
  FiRotateCcw,
  FiSearch,
  FiShield,
  FiX,
} from "react-icons/fi";
import PendingDeliveriesPanel from "./PendingDeliveriesPanel";
import SegmentedTabs from "@/components/shared/segmented-tabs/SegmentedTabs";
import BarcodeInput from "@/components/shared/barcode-scanner/BarcodeInput";
import CameraScannerDialog from "@/components/shared/barcode-scanner/CameraScannerDialog";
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
import DraftRecoveryBanner from "@/components/shared/draft/DraftRecoveryBanner";
import DraftStatusBadge from "@/components/shared/draft/DraftStatusBadge";
import { useT } from "@/i18n/LocaleProvider";
import { useAutoSaveDraft } from "@/hooks/useAutoSaveDraft";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import { usePreservedState, useScrollRestoration } from "@/hooks/usePreservedState";
import { useSingleFlight } from "@/hooks/useSingleFlight";
import { useTransactionGuard } from "@/hooks/useTransactionGuard";
import { invalidateAfterMutation } from "@/lib/cacheInvalidation";
import { formatDateTime } from "@/lib/format";
import { makeIdempotencyKey } from "@/lib/idempotency";
import { useAppSelector } from "@/redux/store/hooks";
import { lookupMedicinesAction } from "@/services/actions/medicines.action";
import {
  createSalesReturnAction,
  getReturnInspectionsAction,
  getSaleAction,
  getSalesAction,
  getSalesReturnsAction,
  resolveReturnInspectionAction,
  searchReturnableSalesAction,
  verifySalesReturnAction,
} from "@/services/actions/sales.action";
import { notify } from "@/services/utils/helpers/alerts";
import { isConnectivityError } from "@/services/utils/httpError";
import { safeAction } from "@/services/utils/safeAction";
import type { Paginated } from "@/services/types/api_interface";
import type { PaymentMethod, ReturnCondition } from "@/services/types/enums";
import type { LookupMedicine } from "@/services/types/medicine_interface";
import type {
  ReturnableSaleMatch,
  SaleInvoice,
  SaleReturn,
} from "@/services/types/sale_interface";
import type { ReturnInspectionRow } from "@/services/sales/salesReturnInspection.service";

export default function SalesView({
  initialSales,
  initialReturns,
}: {
  initialSales: Paginated<SaleInvoice>;
  initialReturns: Paginated<SaleReturn>;
}) {
  const { t, locale } = useT();
  const profile = useAppSelector((s) => s.user.profile);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);
  const isOwner = profile?.role === "owner";
  const canReturn =
    isOwner || Boolean(profile?.permissions?.canProcessReturns);

  useScrollRestoration("sales");

  const searchParams = useSearchParams();
  const [tab, setTab] = usePreservedState<
    "invoices" | "deliveries" | "returns" | "inspections"
  >("sales:tab", "invoices");

  useEffect(() => {
    const requested = searchParams?.get("tab");
    if (
      requested === "deliveries" ||
      requested === "invoices" ||
      requested === "returns" ||
      requested === "inspections"
    ) {
      setTab(requested);
    }
  }, [searchParams, setTab]);
  const [page, setPage] = usePreservedState("sales:page", 1);
  const [retPage, setRetPage] = usePreservedState("sales:retPage", 1);
  const [search, setSearch] = usePreservedState("sales:search", "");
  const [statusFilter, setStatusFilter] = usePreservedState(
    "sales:status",
    "",
  );
  const [pending, startTransition] = useTransition();
  const singleFlight = useSingleFlight();
  const returnTxGuard = useTransactionGuard("sales_return");
  const returnIdempotencyKeyRef = useRef<string>(makeIdempotencyKey("ret"));

  const [detail, setDetail] = useState<SaleInvoice | null>(null);
  const [returnTarget, setReturnTarget] = useState<SaleInvoice | null>(null);
  const [highlightMedicineId, setHighlightMedicineId] = useState<string | null>(
    null,
  );
  const [returnLines, setReturnLines] = useState<
    Record<string, { qty: number; condition: ReturnCondition }>
  >({});
  const [returnReason, setReturnReason] = useState("");
  const [refundMethod, setRefundMethod] = useState<
    PaymentMethod | "customer_credit"
  >("cash");
  const [refundOverrideReason, setRefundOverrideReason] = useState("");
  const [submittingReturn, startReturn] = useTransition();

  const returnDraft = useAutoSaveDraft({
    formType: "sales_return",
    draftId: returnTarget?._id ?? "none",
    branchId: selectedBranchId || null,
    data: {
      returnLines,
      returnReason,
      refundMethod,
      refundOverrideReason,
    },
    isDirty:
      Boolean(returnReason.trim()) ||
      Boolean(refundOverrideReason.trim()) ||
      Object.values(returnLines).some((l) => l.qty > 0),
    enabled: Boolean(returnTarget),
    onRestore: (saved) => {
      if (saved.returnLines && typeof saved.returnLines === "object")
        setReturnLines(saved.returnLines);
      if (typeof saved.returnReason === "string")
        setReturnReason(saved.returnReason);
      if (saved.refundMethod) setRefundMethod(saved.refundMethod);
      if (typeof saved.refundOverrideReason === "string")
        setRefundOverrideReason(saved.refundOverrideReason);
    },
  });

  // Search Returnable Sales Modal (by Medicine / Barcode / Invoice # / Phone / Date)
  const [returnSearchOpen, setReturnSearchOpen] = useState(false);
  const [retCameraOpen, setRetCameraOpen] = useState(false);
  const [retSearchBarcode, setRetSearchBarcode] = useState("");
  const [retSearchMedicine, setRetSearchMedicine] = useState("");
  const [selectedReturnMedicine, setSelectedReturnMedicine] = useState<{
    _id: string;
    brandName: string;
    brandNameAr?: string;
    barcode?: string;
    concentration?: string;
    dosageForm?: string;
    status?: string;
  } | null>(null);
  const [retMedCandidates, setRetMedCandidates] = useState<LookupMedicine[]>(
    [],
  );
  const [retMedSearching, setRetMedSearching] = useState(false);
  const [retSearchInvoice, setRetSearchInvoice] = useState("");
  const [retSearchPhone, setRetSearchPhone] = useState("");
  const [retSearchLoading, setRetSearchLoading] = useState(false);
  const [retSearchHasSearched, setRetSearchHasSearched] = useState(false);
  const [retSearchMatches, setRetSearchMatches] = useState<
    ReturnableSaleMatch[]
  >([]);

  // Verified Return Modal (by Invoice # + Customer Phone)
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [verifyInvoiceNum, setVerifyInvoiceNum] = useState("");
  const [verifyPhone, setVerifyPhone] = useState("");
  const [verifying, setVerifying] = useState(false);

  const salesMatchesInitial =
    page === 1 && !search && !statusFilter && !selectedBranchId;
  const salesQuery = useCachedQuery<Paginated<SaleInvoice>>({
    domain: "sales:list",
    params: {
      page,
      search: search || undefined,
      status: statusFilter || undefined,
    },
    tags: ["sales"],
    staleTimeMs: 30_000,
    enabled: tab === "invoices",
    initialData: salesMatchesInitial ? initialSales : undefined,
    initialParamsMatch: salesMatchesInitial,
    fetcher: async () => {
      const res = await getSalesAction({
        page,
        limit: 25,
        search: search || undefined,
        status: statusFilter || undefined,
        branchId: selectedBranchId || undefined,
      });
      if (!res.ok) return res;
      return { ok: true, data: res.data.data };
    },
  });

  const returnsMatchesInitial = retPage === 1 && !selectedBranchId;
  const returnsQuery = useCachedQuery<Paginated<SaleReturn>>({
    domain: "sales:returns",
    params: { page: retPage },
    tags: ["sales-returns"],
    staleTimeMs: 0,
    enabled: tab === "returns",
    initialData: returnsMatchesInitial ? initialReturns : undefined,
    initialParamsMatch: returnsMatchesInitial,
    fetcher: async () => {
      const res = await getSalesReturnsAction({
        page: retPage,
        limit: 25,
        branchId: selectedBranchId || undefined,
      });
      if (!res.ok) return res;
      return { ok: true, data: res.data.data };
    },
  });

  const inspectionsQuery = useCachedQuery<ReturnInspectionRow[]>({
    domain: "sales:inspections",
    params: { branchId: selectedBranchId || "all" },
    tags: ["sales-returns"],
    staleTimeMs: 0,
    enabled: tab === "inspections",
    fetcher: async () => {
      const res = await getReturnInspectionsAction({
        branchId: selectedBranchId || undefined,
      });
      if (!res.ok) return res;
      return { ok: true, data: res.data.data ?? [] };
    },
  });

  const sales = salesQuery.data ?? initialSales;
  const returns = returnsQuery.data ?? initialReturns;
  const inspections = inspectionsQuery.data ?? [];

  const refreshSales = (nextPage?: number) => {
    if (nextPage !== undefined && nextPage !== page) {
      setPage(nextPage);
      return;
    }
    void salesQuery.refetch({ force: true });
  };

  const refreshReturns = (nextPage?: number) => {
    if (nextPage !== undefined && nextPage !== retPage) {
      setRetPage(nextPage);
      return;
    }
    void returnsQuery.refetch({ force: true });
  };

  const refreshInspections = () => {
    void inspectionsQuery.refetch({ force: true });
  };

  // Debounced disambiguated medicine candidate lookup for Return Invoice search
  useEffect(() => {
    const q = retSearchMedicine.trim();
    if (!returnSearchOpen || selectedReturnMedicine || q.length < 2) {
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setRetMedSearching(true);
      try {
        const res = await lookupMedicinesAction({
          q,
          includeArchived: true,
          limit: 12,
        });
        if (!cancelled && res.ok) {
          setRetMedCandidates(res.data.data ?? []);
        }
      } finally {
        if (!cancelled) setRetMedSearching(false);
      }
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [returnSearchOpen, retSearchMedicine, selectedReturnMedicine]);

  const handleVerifyInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyInvoiceNum.trim()) return;
    await singleFlight.run("verify-invoice", async () => {
      setVerifying(true);
      try {
        const res = await verifySalesReturnAction({
          invoiceNumber: verifyInvoiceNum.trim(),
          customerPhone: verifyPhone.trim() || undefined,
        });
        if (!res.ok) {
          notify.apiError(res.error);
          return;
        }
        const verified = res.data.data;
        const inv = verified.invoice;
        const map: Record<string, { qty: number; condition: ReturnCondition }> =
          {};
        for (const it of verified.returnableItems ?? []) {
          map[it.salesInvoiceItemId] = { qty: 0, condition: "sellable" };
        }
        setReturnLines(map);
        setReturnReason("");
        setHighlightMedicineId(null);
        setVerifyOpen(false);
        setVerifyInvoiceNum("");
        setVerifyPhone("");
        setReturnTarget({
          ...inv,
          items: (verified.returnableItems ?? []).map((ri) => ({
            _id: ri.salesInvoiceItemId,
            medicineId: ri.medicineId,
            medicineName: ri.medicineName,
            quantity: ri.quantity,
            returnedQuantity: ri.returnedQuantity,
            remainingReturnable: Math.max(0, ri.quantity - ri.returnedQuantity),
            unitPriceMinor: ri.unitSellingPriceMinor,
            unitSellingPriceMinor: ri.unitSellingPriceMinor,
            discountMinor: 0,
            lineTotalMinor: ri.lineTotalMinor,
          })),
        });
      } finally {
        setVerifying(false);
      }
    });
  };

  const handleResolveInspection = (
    id: string,
    outcome: "restocked_sellable" | "damaged" | "expired" | "opened",
  ) => {
    void singleFlight.run(`inspection:${id}`, () =>
      new Promise<void>((resolve) => {
        startTransition(async () => {
          try {
            const res = await resolveReturnInspectionAction(id, { outcome });
            if (!res.ok) return notify.apiError(res.error);
            notify.success(t("return.inspectionResolved"));
            invalidateAfterMutation("return_inspection_resolved");
            refreshInspections();
          } finally {
            resolve();
          }
        });
      }),
    );
  };

  const openDetail = (id: string) => {
    startTransition(async () => {
      const res = await getSaleAction(id);
      if (res.ok) setDetail(res.data.data);
      else notify.apiError(res.error);
    });
  };

  const openReturnModal = (id: string, focusMedicineId?: string) => {
    startTransition(async () => {
      const res = await getSaleAction(id);
      if (!res.ok) return notify.apiError(res.error);
      const inv = res.data.data;
      const map: Record<string, { qty: number; condition: ReturnCondition }> = {};
      for (const it of inv.items ?? []) {
        map[it._id] = { qty: 0, condition: "sellable" };
      }
      setReturnLines(map);
      setReturnReason("");
      returnIdempotencyKeyRef.current = makeIdempotencyKey("ret");
      returnTxGuard.clearUnconfirmed();
      setHighlightMedicineId(focusMedicineId ?? null);
      setRefundMethod(
        inv.paymentMethod === "wallet" ||
          inv.paymentMethod === "bank_transfer" ||
          inv.paymentMethod === "visa"
          ? inv.paymentMethod
          : "cash",
      );
      setRefundOverrideReason("");
      setReturnTarget(inv);
    });
  };

  const runReturnableSearch = async (overrides?: {
    medicineId?: string;
    barcode?: string;
    clearMedicineId?: boolean;
  }) => {
    const medId = overrides?.clearMedicineId
      ? ""
      : (overrides?.medicineId ?? selectedReturnMedicine?._id ?? "").trim();
    const bc = (overrides?.barcode ?? retSearchBarcode).trim();
    const medText = medId ? "" : retSearchMedicine.trim();
    const inv = retSearchInvoice.trim();
    const phone = retSearchPhone.trim();
    if (!medId && !bc && !medText && !inv && !phone) {
      notify.error(t("return.searchCriteriaRequired"));
      return;
    }
    setRetSearchLoading(true);
    setRetSearchHasSearched(true);
    try {
      const res = await searchReturnableSalesAction({
        medicineId: medId || undefined,
        barcode: medId ? undefined : bc || undefined,
        medicineName: medText || undefined,
        invoiceNumber: inv || undefined,
        customerPhone: phone || undefined,
        branchId: selectedBranchId || undefined,
        limit: 25,
      });
      if (!res.ok) return notify.apiError(res.error);
      setRetSearchMatches(res.data.data.matches ?? []);
    } finally {
      setRetSearchLoading(false);
    }
  };

  const originalReturnMethods = new Set<string>(
    (returnTarget?.payments ?? []).map((p) => p.paymentMethod),
  );
  if (
    originalReturnMethods.size === 0 &&
    returnTarget?.paymentMethod &&
    ["cash", "wallet", "bank_transfer", "visa"].includes(
      returnTarget.paymentMethod,
    )
  ) {
    originalReturnMethods.add(returnTarget.paymentMethod);
  }
  const isRefundOverride =
    refundMethod !== "customer_credit" &&
    originalReturnMethods.size > 0 &&
    !originalReturnMethods.has(refundMethod);

  const submitReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTarget) return;
    const chosen = Object.entries(returnLines)
      .filter(([, v]) => v.qty > 0)
      .map(([salesInvoiceItemId, v]) => ({
        salesInvoiceItemId,
        quantity: v.qty,
        condition: v.condition,
      }));
    if (!chosen.length) {
      notify.error(t("return.selectAtLeastOne"));
      return;
    }
    for (const ch of chosen) {
      const orig = returnTarget.items?.find(
        (it) => it._id === ch.salesInvoiceItemId,
      );
      const maxReturnable = orig
        ? Math.max(0, orig.quantity - (orig.returnedQuantity || 0))
        : 0;
      if (!orig || ch.quantity > maxReturnable) {
        notify.error(t("return.qtyExceedsReturnable"));
        return;
      }
    }
    if (isRefundOverride && refundOverrideReason.trim().length < 3) {
      notify.error(t("return.overrideReasonRequired"));
      return;
    }
    const estimatedRefundMinor = chosen.reduce((sum, ch) => {
      const item = returnTarget.items?.find(
        (it) => it._id === ch.salesInvoiceItemId,
      );
      if (!item || !item.quantity) return sum;
      return (
        sum +
        Math.round((item.lineTotalMinor * ch.quantity) / item.quantity)
      );
    }, 0);

    void singleFlight.run("submit-return", () =>
      new Promise<void>((resolve) => {
        startReturn(async () => {
          try {
            const idempotencyKey = returnIdempotencyKeyRef.current;
            const res = await safeAction(() =>
              createSalesReturnAction({
                salesInvoiceId: returnTarget._id,
                items: chosen,
                ...(refundMethod === "customer_credit"
                  ? { refundToCustomerCreditMinor: estimatedRefundMinor }
                  : {
                      paymentMethod: refundMethod,
                      refundOverrideReason: isRefundOverride
                        ? refundOverrideReason.trim()
                        : undefined,
                    }),
                reason: returnReason.trim(),
                idempotencyKey,
              }),
            );
            if (!res.ok) {
              if (isConnectivityError(res.error)) {
                returnTxGuard.markUnconfirmed(idempotencyKey);
                return;
              }
              return notify.apiError(res.error, { isCriticalMutation: true });
            }
            returnTxGuard.clearUnconfirmed();
            returnDraft.clearDraftOnSuccess();
            returnIdempotencyKeyRef.current = makeIdempotencyKey("ret");
            notify.success(t("return.success"));
            invalidateAfterMutation("sales_return_created");
            setReturnTarget(null);
            setHighlightMedicineId(null);
            setRetSearchMatches([]);
            setRetSearchHasSearched(false);
            refreshSales();
            refreshReturns(1);
          } finally {
            resolve();
          }
        });
      }),
    );
  };

  const saleColumns: Column<SaleInvoice>[] = [
    {
      key: "invoiceNumber",
      header: t("purchase.invoiceNumber"),
      cell: (s) => (
        <span className="font-mono font-semibold">{s.invoiceNumber}</span>
      ),
    },
    {
      key: "branch",
      header: t("purchase.branch"),
      cell: (s) => s.branch?.name || "—",
    },
    {
      key: "cashier",
      header: t("sales.cashier"),
      cell: (s) => s.cashier?.fullName || "—",
    },
    {
      key: "soldAt",
      header: t("sales.soldAt"),
      cell: (s) => (
        <span className="text-xs">{formatDateTime(s.soldAt, locale)}</span>
      ),
    },
    {
      key: "total",
      header: t("pos.lineTotal"),
      cell: (s) => <Money minor={s.totalMinor} />,
    },
    {
      key: "paymentMethod",
      header: t("payment.methods"),
      cell: (s) => (
        <div className="flex flex-wrap items-center gap-1">
          <StatusBadge value={s.paymentMethod} />
          {s.paymentStatus && s.paymentStatus !== "paid" && (
            <StatusBadge value={s.paymentStatus} />
          )}
        </div>
      ),
    },
    ...(isOwner
      ? [
          {
            key: "profit",
            header: t("sales.profit"),
            hideable: true,
            cell: (s: SaleInvoice) => (
              <Money minor={s.grossProfitMinor} tone="deposit" />
            ),
          },
        ]
      : []),
    {
      key: "status",
      header: t("app.status"),
      cell: (s) => <StatusBadge value={s.status} />,
    },
    {
      key: "actions",
      header: t("app.actions"),
      align: "end",
      cell: (s) => (
        <div className="flex justify-end gap-1.5">
          <AppButton size="sm" variant="ghost" onClick={() => openDetail(s._id)}>
            <FiEye className="size-3.5" />
          </AppButton>
          {canReturn && s.status !== "fully_returned" && (
            <AppButton
              size="sm"
              variant="outline"
              onClick={() => openReturnModal(s._id)}
            >
              <FiRotateCcw className="size-3.5" />
              {t("return.processReturn")}
            </AppButton>
          )}
        </div>
      ),
    },
  ];

  const returnColumns: Column<SaleReturn>[] = [
    {
      key: "returnedAt",
      header: t("app.date"),
      cell: (r) => (
        <span className="text-xs">{formatDateTime(r.returnedAt, locale)}</span>
      ),
    },
    {
      key: "invoice",
      header: t("purchase.invoiceNumber"),
      cell: (r) => (
        <span className="font-mono text-xs font-semibold">
          {typeof r.salesInvoiceId === "object" && r.salesInvoiceId
            ? r.salesInvoiceId.invoiceNumber
            : "—"}
        </span>
      ),
    },
    {
      key: "branch",
      header: t("purchase.branch"),
      cell: (r) =>
        r.branch?.name ||
        (typeof r.branchId === "object" && r.branchId ? r.branchId.name : "—"),
    },
    {
      key: "refund",
      header: t("return.refundAmount"),
      cell: (r) => <Money minor={r.totalRefundMinor} tone="withdrawal" />,
    },
    {
      key: "method",
      header: t("payment.methods"),
      cell: (r) => <StatusBadge value={r.paymentMethod} />,
    },
    {
      key: "reason",
      header: t("return.reason"),
      cell: (r) => (
        <span className="text-xs text-muted-foreground">{r.reason}</span>
      ),
    },
    {
      key: "pdf",
      header: t("app.actions"),
      align: "end",
      cell: (r) => (
        <div className="flex justify-end gap-1">
          <a
            href={`/api/sales/returns/${r._id}/pdf?lang=${locale}&format=a4`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-input bg-background px-2 text-[11px] font-semibold hover:bg-accent"
          >
            <FiDownload className="size-3" />
            {t("pdf.a4")}
          </a>
          <a
            href={`/api/sales/returns/${r._id}/pdf?lang=${locale}&format=thermal`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-input bg-background px-2 text-[11px] font-semibold hover:bg-accent"
          >
            <FiDownload className="size-3" />
            {t("pdf.thermal")}
          </a>
        </div>
      ),
    },
  ];

  const inspectionColumns: Column<ReturnInspectionRow>[] = [
    {
      key: "createdAt",
      header: t("app.date"),
      cell: (row) => (
        <span className="text-xs">
          {row.createdAt ? formatDateTime(row.createdAt, locale) : "—"}
        </span>
      ),
    },
    {
      key: "medicine",
      header: t("pos.medicine"),
      cell: (row) => (
        <div>
          <div className="font-semibold">{row.medicineId?.brandName || "—"}</div>
          {row.medicineId?.brandNameAr && (
            <div className="text-xs text-muted-foreground">
              {row.medicineId.brandNameAr}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "branch",
      header: t("purchase.branch"),
      cell: (row) => row.branchId?.name || "—",
    },
    {
      key: "qty",
      header: t("pos.qty"),
      cell: (row) => <span className="num font-bold">{row.quantity}</span>,
    },
    {
      key: "status",
      header: t("app.status"),
      cell: (row) => <StatusBadge value={row.status} />,
    },
    {
      key: "actions",
      header: t("app.actions"),
      align: "end",
      cell: (row) =>
        row.status === "pending" && canReturn ? (
          <div className="flex flex-wrap justify-end gap-1">
            <AppButton
              size="sm"
              onClick={() =>
                handleResolveInspection(row._id, "restocked_sellable")
              }
            >
              <FiCheckCircle className="size-3.5" />
              {t("return.resolveSellable")}
            </AppButton>
            <AppButton
              size="sm"
              variant="outline"
              onClick={() => handleResolveInspection(row._id, "damaged")}
            >
              {t("return.resolveDamaged")}
            </AppButton>
            <AppButton
              size="sm"
              variant="outline"
              onClick={() => handleResolveInspection(row._id, "expired")}
            >
              {t("return.resolveExpired")}
            </AppButton>
            <AppButton
              size="sm"
              variant="outline"
              onClick={() => handleResolveInspection(row._id, "opened")}
            >
              {t("return.resolveOpened")}
            </AppButton>
          </div>
        ) : null,
    },
  ];

  return (
    <div className="space-y-3.5 p-3 lg:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedTabs
          value={tab}
          onChange={setTab}
          options={[
            { value: "invoices", label: t("sales.invoicesTab") },
            { value: "deliveries", label: t("delivery.pendingTab") },
            { value: "returns", label: t("sales.returnsTab") },
            ...(canReturn
              ? [{ value: "inspections" as const, label: t("return.inspectionsTab") }]
              : []),
          ]}
        />
        {canReturn && (
          <div className="flex flex-wrap items-center gap-2">
            <AppButton
              variant="outline"
              onClick={() => {
                setRetSearchMatches([]);
                setReturnSearchOpen(true);
              }}
            >
              <FiSearch className="size-4 text-main-color" />
              {t("return.findSaleTitle")}
            </AppButton>
            <AppButton variant="outline" onClick={() => setVerifyOpen(true)}>
              <FiShield className="size-4 text-main-color" />
              {t("return.verifyTitle")}
            </AppButton>
          </div>
        )}
      </div>

      {tab === "invoices" ? (
        <div className="space-y-4">
          <CachedDataNotice
            isOfflineData={salesQuery.isOfflineData}
            isRefreshing={salesQuery.isRefreshing}
            onRefresh={() => void salesQuery.refetch({ force: true })}
          />
          <DataTable
            columns={saleColumns}
            rows={sales.data}
            rowKey={(r) => r._id}
            loading={pending || salesQuery.isLoading}
            storageKey="sales-invoices"
            toolbar={
              <div className="flex flex-wrap items-center gap-2">
                <SearchInput
                  value={search}
                  onChange={(v) => {
                    setPage(1);
                    setSearch(v);
                  }}
                  placeholder={t("purchase.invoiceNumber")}
                />
                <FilterSelect
                  value={statusFilter}
                  onChange={(v) => {
                    setPage(1);
                    setStatusFilter(v);
                  }}
                  allLabel={t("app.all")}
                  options={[
                    { value: "completed", label: t("status.completed") },
                    {
                      value: "partially_returned",
                      label: t("status.partially_returned"),
                    },
                    {
                      value: "fully_returned",
                      label: t("status.fully_returned"),
                    },
                  ]}
                />
              </div>
            }
          />
          <TablePagination meta={sales.meta} onPage={setPage} />
        </div>
      ) : tab === "deliveries" ? (
        <PendingDeliveriesPanel onOpenDetail={openDetail} />
      ) : tab === "returns" ? (
        <div className="space-y-4">
          <CachedDataNotice
            isOfflineData={returnsQuery.isOfflineData}
            isRefreshing={returnsQuery.isRefreshing}
            onRefresh={() => void returnsQuery.refetch({ force: true })}
          />
          <DataTable
            columns={returnColumns}
            rows={returns.data}
            rowKey={(r) => r._id}
            loading={pending || returnsQuery.isLoading}
            storageKey="sales-returns"
          />
          <TablePagination meta={returns.meta} onPage={setRetPage} />
        </div>
      ) : (
        <div className="space-y-4">
          <CachedDataNotice
            isOfflineData={inspectionsQuery.isOfflineData}
            isRefreshing={inspectionsQuery.isRefreshing}
            onRefresh={() => void inspectionsQuery.refetch({ force: true })}
          />
          <DataTable
            columns={inspectionColumns}
            rows={inspections}
            rowKey={(r) => r._id}
            loading={pending || inspectionsQuery.isLoading}
            storageKey="sales-return-inspections"
          />
        </div>
      )}

      {/* Invoice Detail Modal */}
      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={`${t("sales.invoiceDetail")} — ${detail?.invoiceNumber ?? ""}`}
        size="lg"
      >
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 p-3 text-xs">
              <div className="space-y-0.5">
                <div className="font-bold">
                  {detail.branch?.name} · {detail.cashier?.fullName}
                </div>
                <div className="text-muted-foreground">
                  {formatDateTime(detail.soldAt, locale)}
                </div>
                {detail.customer && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="font-semibold text-foreground">
                      {detail.customer.name || detail.customer.phone}
                    </span>
                    <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-semibold">
                      {t(
                        `customer.type.${detail.customer.customerType ?? "individual"}`,
                      )}
                    </span>
                    <span className="font-mono text-muted-foreground" dir="ltr">
                      {detail.customer.phone}
                    </span>
                  </div>
                )}
              </div>
              <StatusBadge value={detail.status} />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 text-start">{t("pos.medicine")}</th>
                    <th className="py-2 text-center">{t("pos.qty")}</th>
                    <th className="py-2 text-end">{t("pos.price")}</th>
                    <th className="py-2 text-end">{t("pos.lineTotal")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {detail.items?.map((it) => (
                    <tr key={it._id}>
                      <td className="py-2 font-semibold">
                        <div>{it.medicineName}</div>
                        {it.soldWithoutStock && (it.shortageQuantity ?? 0) > 0 && (
                          <div className="mt-0.5 inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                            {t("pos.soldWithoutStockDetail", {
                              shortage: it.shortageQuantity ?? 0,
                              total: it.quantity,
                            })}
                          </div>
                        )}
                        {(it.stripsPerPackSnapshot ?? 1) >= 2 && (
                          <div className="text-[10px] font-normal text-muted-foreground">
                            {it.saleUnit === "strip"
                              ? `${it.saleQuantity ?? it.quantity} ${t("packaging.stripUnit")}`
                              : `${it.saleQuantity ?? Math.floor(it.quantity / (it.stripsPerPackSnapshot ?? 1))} ${t("packaging.packUnit")} (${it.quantity} ${t("packaging.stripsTotal")})`}
                          </div>
                        )}
                      </td>
                      <td className="num py-2 text-center">
                        {it.saleUnit === "pack" && (it.stripsPerPackSnapshot ?? 1) >= 2
                          ? `${it.saleQuantity ?? it.quantity} ${t("packaging.packUnit")}`
                          : it.saleUnit === "strip" && (it.stripsPerPackSnapshot ?? 1) >= 2
                            ? `${it.saleQuantity ?? it.quantity} ${t("packaging.stripUnit")}`
                            : it.quantity}
                        {it.returnedQuantity > 0 && (
                          <span className="ms-1 text-destructive">
                            (-{it.returnedQuantity})
                          </span>
                        )}
                      </td>
                      <td className="py-2 text-end">
                        <Money
                          minor={
                            it.saleUnitPriceMinor ??
                            it.unitSellingPriceMinor ??
                            it.unitPriceMinor
                          }
                        />
                      </td>
                      <td className="py-2 text-end">
                        <Money minor={it.lineTotalMinor} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-1.5 border-t border-border pt-3 text-xs">
              <div className="flex justify-between text-sm font-bold">
                <span>{t("pos.totalDue")}</span>
                <Money minor={detail.totalMinor} />
              </div>
              {detail.payments?.map((p, i) => (
                <div
                  key={i}
                  className="flex justify-between text-muted-foreground"
                >
                  <span>
                    {t(`status.${p.paymentMethod}`)}
                    {p.referenceNumber ? ` (${p.referenceNumber})` : ""}
                  </span>
                  <Money minor={p.amountMinor} />
                </div>
              ))}
              {(detail.creditAppliedMinor ?? 0) > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
                  <span>{t("pos.creditApplied")}</span>
                  <Money minor={detail.creditAppliedMinor ?? 0} />
                </div>
              )}
              {(detail.unpaidMinor ?? 0) > 0 && (
                <div className="flex justify-between font-semibold text-red-700 dark:text-red-300">
                  <span>{t("pos.remainingToDebt")}</span>
                  <Money minor={detail.unpaidMinor ?? 0} />
                </div>
              )}
              {isOwner && detail.totalCogsMinor !== undefined && (
                <>
                  <div className="flex justify-between text-muted-foreground">
                    <span>{t("sales.cogs")}</span>
                    <Money minor={detail.totalCogsMinor} />
                  </div>
                  <div className="flex justify-between">
                    <span>{t("sales.profit")}</span>
                    <Money minor={detail.grossProfitMinor} tone="deposit" />
                  </div>
                </>
              )}
              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <a
                  href={`/api/sales/${detail._id}/pdf?lang=${locale}&format=a4`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-input bg-background px-3 text-xs font-semibold hover:bg-accent"
                >
                  <FiDownload className="size-3.5" />
                  {t("pdf.exportA4")}
                </a>
                <a
                  href={`/api/sales/${detail._id}/pdf?lang=${locale}&format=thermal`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-input bg-background px-3 text-xs font-semibold hover:bg-accent"
                >
                  <FiDownload className="size-3.5" />
                  {t("pdf.exportThermal")}
                </a>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Process Cash Return Modal */}
      <Modal
        open={!!returnTarget}
        onClose={() => {
          setReturnTarget(null);
          setHighlightMedicineId(null);
        }}
        title={`${t("return.title")} — ${returnTarget?.invoiceNumber ?? ""}`}
        size="lg"
      >
        {returnTarget &&
          (() => {
            const eligibleItems = [...(returnTarget.items ?? [])]
              .filter(
                (it) =>
                  Math.max(0, it.quantity - (it.returnedQuantity || 0)) > 0,
              )
              .sort((a, b) => {
                if (!highlightMedicineId) return 0;
                const aMatch = a.medicineId === highlightMedicineId ? 0 : 1;
                const bMatch = b.medicineId === highlightMedicineId ? 0 : 1;
                return aMatch - bMatch;
              });

            return (
              <form onSubmit={submitReturn} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <DraftRecoveryBanner draft={returnDraft} className="flex-1" />
                  <DraftStatusBadge status={returnDraft.status} />
                </div>
                {eligibleItems.length === 0 ? (
                  <p className="rounded-xl border border-border bg-muted/20 p-4 text-center text-xs text-muted-foreground">
                    {t("return.noReturnableItems")}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {eligibleItems.map((it) => {
                      const maxQty = Math.max(
                        0,
                        it.quantity - (it.returnedQuantity || 0),
                      );
                      const isHighlighted =
                        Boolean(highlightMedicineId) &&
                        it.medicineId === highlightMedicineId;
                      const st = returnLines[it._id] ?? {
                        qty: 0,
                        condition: "sellable" as ReturnCondition,
                      };
                      const unitMinor =
                        it.saleUnitPriceMinor ??
                        it.unitSellingPriceMinor ??
                        it.unitPriceMinor ??
                        0;
                      return (
                        <div
                          key={it._id}
                          className={`grid grid-cols-1 items-center gap-2 rounded-xl border p-3 text-xs sm:grid-cols-12 ${
                            isHighlighted
                              ? "border-main-color/60 bg-main-color/5"
                              : "border-border"
                          }`}
                        >
                          <div className="sm:col-span-5 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5 font-bold">
                              <span>{it.medicineName}</span>
                              {isHighlighted && (
                                <span className="rounded-md bg-main-color/15 px-1.5 py-0.5 text-[10px] font-semibold text-main-color">
                                  {t("return.searchedItemBadge")}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                              <span>
                                {t("return.soldQty")}: <strong>{it.quantity}</strong>
                              </span>
                              {(it.returnedQuantity || 0) > 0 && (
                                <span>
                                  · {t("return.previouslyReturned")}:{" "}
                                  <strong>{it.returnedQuantity}</strong>
                                </span>
                              )}
                              <span>
                                · {t("return.returnableQty")}:{" "}
                                <strong className="text-emerald-700 dark:text-emerald-400">
                                  {maxQty}
                                </strong>
                                {(it.stripsPerPackSnapshot ?? 1) >= 2
                                  ? ` ${t("packaging.stripsTotal")} (${it.saleUnit === "strip" ? t("packaging.stripUnit") : t("packaging.packUnit")})`
                                  : ""}
                              </span>
                            </div>
                            {unitMinor > 0 && (
                              <div className="text-[11px] text-muted-foreground">
                                {t("return.unitPrice")}:{" "}
                                <Money minor={unitMinor} />
                              </div>
                            )}
                          </div>
                          <div className="sm:col-span-3">
                            <input
                              type="number"
                              min={0}
                              max={maxQty}
                              value={st.qty}
                              onChange={(e) =>
                                setReturnLines((prev) => ({
                                  ...prev,
                                  [it._id]: {
                                    ...st,
                                    qty: Math.min(
                                      maxQty,
                                      Math.max(0, Number(e.target.value) || 0),
                                    ),
                                  },
                                }))
                              }
                              className="num h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs"
                            />
                          </div>
                          <div className="sm:col-span-4">
                            <select
                              value={st.condition}
                              onChange={(e) =>
                                setReturnLines((prev) => ({
                                  ...prev,
                                  [it._id]: {
                                    ...st,
                                    condition: e.target
                                      .value as ReturnCondition,
                                  },
                                }))
                              }
                              className="h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs"
                            >
                              <option value="sellable">
                                {t("return.sellable")}
                              </option>
                              <option value="damaged">
                                {t("return.damaged")}
                              </option>
                              <option value="expired">
                                {t("return.expired")}
                              </option>
                              <option value="opened">
                                {t("return.conditionOpened")}
                              </option>
                              <option value="quarantined">
                                {t("return.conditionQuarantined")}
                              </option>
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Refund Payment Method Selection */}
                <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold">
                      {t("return.refundMethod")} *
                    </span>
                    <span className="text-muted-foreground">
                      {t("return.originalMethod")}:{" "}
                      <strong>
                        {t(`status.${returnTarget.paymentMethod}`)}
                      </strong>
                    </span>
                  </div>
                  <select
                    value={refundMethod}
                    onChange={(e) =>
                      setRefundMethod(
                        e.target.value as PaymentMethod | "customer_credit",
                      )
                    }
                    className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs font-semibold outline-none"
                  >
                    <option value="cash">{t("status.cash")}</option>
                    <option value="wallet">{t("status.wallet")}</option>
                    <option value="bank_transfer">
                      {t("status.bank_transfer")}
                    </option>
                    <option value="visa">{t("status.visa")}</option>
                    {returnTarget.customerId && (
                      <option value="customer_credit">
                        {t("return.creditToCustomer")}
                      </option>
                    )}
                  </select>
                  {isRefundOverride && (
                    <input
                      required
                      minLength={3}
                      value={refundOverrideReason}
                      onChange={(e) => setRefundOverrideReason(e.target.value)}
                      placeholder={`${t("return.overrideReasonPlaceholder")} *`}
                      className="h-9 w-full rounded-xl border border-amber-500/60 bg-background px-3 text-xs outline-none focus:border-amber-500"
                    />
                  )}
                </div>

                <input
                  required
                  minLength={3}
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  placeholder={`${t("return.reason")} *`}
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-ring"
                />

                {returnTxGuard.isUnconfirmed && (
                  <UnconfirmedTransactionAlert
                    verifying={returnTxGuard.verifying}
                    onVerify={() =>
                      void returnTxGuard.verify({
                        onAlreadyCompleted: () => {
                          returnIdempotencyKeyRef.current =
                            makeIdempotencyKey("ret");
                          invalidateAfterMutation("sales_return_created");
                          setReturnTarget(null);
                          setHighlightMedicineId(null);
                          setRetSearchMatches([]);
                          setRetSearchHasSearched(false);
                          refreshSales();
                          refreshReturns(1);
                        },
                      })
                    }
                    onDismiss={returnTxGuard.clearUnconfirmed}
                  />
                )}

                <div className="flex justify-end gap-2">
                  <AppButton
                    type="button"
                    variant="outline"
                    onClick={() => {
                      returnTxGuard.clearUnconfirmed();
                      setReturnTarget(null);
                      setHighlightMedicineId(null);
                    }}
                  >
                    {t("app.cancel")}
                  </AppButton>
                  <AppButton
                    type="submit"
                    loading={submittingReturn}
                    disabled={
                      eligibleItems.length === 0 || returnTxGuard.isUnconfirmed
                    }
                  >
                    {t("return.processReturn")}
                  </AppButton>
                </div>
              </form>
            );
          })()}
      </Modal>

      {/* Verified Return Modal (Invoice # + Customer Phone) */}
      <Modal
        open={verifyOpen}
        onClose={() => setVerifyOpen(false)}
        title={t("return.verifyTitle")}
        size="sm"
      >
        <form onSubmit={handleVerifyInvoice} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted-foreground">
              {t("purchase.invoiceNumber")} *
            </label>
            <input
              required
              value={verifyInvoiceNum}
              onChange={(e) => setVerifyInvoiceNum(e.target.value)}
              placeholder={t("return.invoiceNumberPlaceholder")}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-ring"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted-foreground">
              {t("return.customerPhoneOptional")}
            </label>
            <input
              value={verifyPhone}
              onChange={(e) => setVerifyPhone(e.target.value)}
              placeholder="+201..."
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-ring"
            />
          </div>
          <div className="flex justify-end gap-2">
            <AppButton
              type="button"
              variant="outline"
              onClick={() => setVerifyOpen(false)}
            >
              {t("app.cancel")}
            </AppButton>
            <AppButton type="submit" loading={verifying}>
              <FiSearch className="size-4" />
              {t("return.verifyBtn")}
            </AppButton>
          </div>
        </form>
      </Modal>

      {/* Search Historical Sales by Medicine / Barcode / Invoice / Phone */}
      <Modal
        open={returnSearchOpen}
        onClose={() => setReturnSearchOpen(false)}
        title={t("return.findSaleTitle")}
        size="lg"
      >
        <div className="space-y-4">
          <div className="space-y-2.5">
            <BarcodeInput
              value={retSearchBarcode}
              onChange={(val) => {
                setRetSearchBarcode(val);
                if (!val.trim() && selectedReturnMedicine && !retSearchMedicine) {
                  setSelectedReturnMedicine(null);
                }
              }}
              clearOnScan={false}
              enablePartialSearch
              partialSearchBranchId={selectedBranchId || undefined}
              onSelectPartialMatch={(match) => {
                setRetSearchBarcode(match.matchedBarcode);
                if (match.medicineId) {
                  setSelectedReturnMedicine({
                    _id: match.medicineId,
                    brandName: match.brandName,
                    brandNameAr: match.brandNameAr ?? undefined,
                    barcode: match.matchedBarcode,
                    concentration: match.concentration ?? undefined,
                    dosageForm: match.dosageForm ?? undefined,
                  });
                  setRetSearchMedicine(match.brandName);
                  setRetMedCandidates([]);
                  void runReturnableSearch({ medicineId: match.medicineId });
                } else {
                  setSelectedReturnMedicine(null);
                  void runReturnableSearch({
                    barcode: match.matchedBarcode,
                    clearMedicineId: true,
                  });
                }
              }}
              onScan={(code) => {
                setRetSearchBarcode(code);
                setSelectedReturnMedicine(null);
                void runReturnableSearch({
                  barcode: code,
                  clearMedicineId: true,
                });
              }}
              onOpenCamera={() => setRetCameraOpen(true)}
              placeholder={t("return.scanBarcodePlaceholder")}
              loading={retSearchLoading}
            />

            {/* Selected Medicine Pill OR Disambiguated Medicine Search */}
            {selectedReturnMedicine ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-main-color/40 bg-main-color/10 px-3 py-2 text-xs">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5 font-bold text-foreground">
                    <span className="text-[11px] font-semibold text-main-color">
                      {t("return.selectedMedicine")}:
                    </span>
                    <span>{selectedReturnMedicine.brandName}</span>
                    {selectedReturnMedicine.brandNameAr && (
                      <span className="text-muted-foreground">
                        ({selectedReturnMedicine.brandNameAr})
                      </span>
                    )}
                    {selectedReturnMedicine.status === "archived" && (
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                        {t("return.archivedMedicineBadge")}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                    {selectedReturnMedicine.concentration && (
                      <span>{selectedReturnMedicine.concentration}</span>
                    )}
                    {selectedReturnMedicine.dosageForm && (
                      <span>· {selectedReturnMedicine.dosageForm}</span>
                    )}
                    {selectedReturnMedicine.barcode && (
                      <span className="font-mono" dir="ltr">
                        · {selectedReturnMedicine.barcode}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedReturnMedicine(null);
                    setRetSearchMedicine("");
                    setRetMedCandidates([]);
                  }}
                  aria-label={t("return.clearMedicineFilter")}
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2 py-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
                >
                  <FiX className="size-3.5" />
                  {t("app.cancel")}
                </button>
              </div>
            ) : (
              <div className="relative">
                <input
                  value={retSearchMedicine}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setRetSearchMedicine(nextVal);
                    if (nextVal.trim().length < 2) {
                      setRetMedCandidates([]);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void runReturnableSearch();
                    }
                  }}
                  placeholder={t("return.medicineSearchPlaceholder")}
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
                />
                {retMedSearching && (
                  <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-[11px] text-muted-foreground">
                    {t("app.loading")}
                  </span>
                )}
                {retMedCandidates.length > 0 && (
                  <div className="mt-1.5 max-h-48 overflow-y-auto rounded-xl border border-border bg-card p-1.5 shadow-md">
                    <div className="px-2 py-1 text-[11px] font-semibold text-muted-foreground">
                      {t("return.selectMedicineCandidate")}
                    </div>
                    <div className="space-y-1">
                      {retMedCandidates.map((cand) => (
                        <button
                          key={cand._id}
                          type="button"
                          onClick={() => {
                            setSelectedReturnMedicine({
                              _id: cand._id,
                              brandName: cand.brandName,
                              brandNameAr: cand.brandNameAr,
                              barcode: cand.barcode,
                              concentration: cand.concentration,
                              dosageForm: cand.dosageForm,
                              status: cand.status,
                            });
                            setRetSearchMedicine(cand.brandName);
                            setRetMedCandidates([]);
                            void runReturnableSearch({ medicineId: cand._id });
                          }}
                          className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-start text-xs transition-colors hover:bg-accent"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 font-semibold text-foreground">
                              <span>{cand.brandName}</span>
                              {cand.brandNameAr && (
                                <span className="text-muted-foreground">
                                  · {cand.brandNameAr}
                                </span>
                              )}
                              {cand.status === "archived" && (
                                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                                  {t("return.archivedMedicineBadge")}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
                              {cand.genericName && <span>{cand.genericName}</span>}
                              {cand.concentration && (
                                <span>· {cand.concentration}</span>
                              )}
                              {cand.dosageForm && <span>· {cand.dosageForm}</span>}
                            </div>
                          </div>
                          {cand.barcode && (
                            <span
                              className="font-mono text-[11px] text-muted-foreground"
                              dir="ltr"
                            >
                              {cand.barcode}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                value={retSearchInvoice}
                onChange={(e) => setRetSearchInvoice(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void runReturnableSearch();
                  }
                }}
                placeholder={t("purchase.invoiceNumber")}
                className="h-9 rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
              />
              <input
                dir="ltr"
                value={retSearchPhone}
                onChange={(e) => setRetSearchPhone(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void runReturnableSearch();
                  }
                }}
                placeholder={t("customer.phone")}
                className="h-9 rounded-xl border border-input bg-background px-3 font-mono text-xs outline-none focus:border-ring"
              />
            </div>

            <div className="flex justify-end">
              <AppButton
                type="button"
                loading={retSearchLoading}
                onClick={() => void runReturnableSearch()}
              >
                <FiSearch className="size-4" />
                {t("app.search")}
              </AppButton>
            </div>
          </div>

          {retSearchMatches.length > 0 ? (
            <div className="max-h-96 space-y-2.5 overflow-y-auto">
              {retSearchMatches.map((m) => (
                <div
                  key={m.invoice._id}
                  className="rounded-xl border border-border bg-muted/20 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div>
                        <span className="font-mono font-bold">
                          {m.invoice.invoiceNumber}
                        </span>{" "}
                        <span className="text-muted-foreground">
                          · {formatDateTime(m.invoice.soldAt, locale)}
                          {m.invoice.branch?.name
                            ? ` · ${m.invoice.branch.name}`
                            : ""}
                          {m.invoice.cashier?.fullName
                            ? ` · ${m.invoice.cashier.fullName}`
                            : ""}
                        </span>
                      </div>
                      {m.invoice.customer && (
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                          <span className="font-semibold text-foreground">
                            {m.invoice.customer.name || m.invoice.customer.phone}
                          </span>
                          {m.invoice.customer.customerType && (
                            <StatusBadge
                              value={m.invoice.customer.customerType}
                            />
                          )}
                          {m.invoice.customer.phone && (
                            <span className="font-mono" dir="ltr">
                              · {m.invoice.customer.phone}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge value={m.invoice.paymentMethod} />
                      <Money minor={m.invoice.totalMinor} />
                      <AppButton
                        size="sm"
                        onClick={() => {
                          setReturnSearchOpen(false);
                          openReturnModal(
                            m.invoice._id,
                            selectedReturnMedicine?._id ||
                              m.matchedItems?.[0]?.medicineId ||
                              undefined,
                          );
                        }}
                      >
                        <FiRotateCcw className="size-3.5" />
                        {t("return.processReturn")}
                      </AppButton>
                    </div>
                  </div>
                  {m.matchedItems?.length > 0 && (
                    <div className="mt-2.5 space-y-1.5 border-t border-border pt-2">
                      {m.matchedItems.map((it) => {
                        const rem =
                          it.remainingReturnable ??
                          Math.max(0, it.quantity - (it.returnedQuantity || 0));
                        const unitMinor =
                          it.saleUnitPriceMinor ??
                          it.unitSellingPriceMinor ??
                          it.unitPriceMinor ??
                          0;
                        const isStripItem = (it.stripsPerPackSnapshot ?? 1) >= 2;
                        const unitLabel = isStripItem
                          ? it.saleUnit === "strip"
                            ? t("packaging.stripUnit")
                            : t("packaging.packUnit")
                          : "";
                        return (
                          <div
                            key={it._id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background px-2.5 py-1.5 text-[11px]"
                          >
                            <div className="min-w-0">
                              <span className="font-semibold text-foreground">
                                {it.medicineName}
                              </span>
                              {unitLabel && (
                                <span className="ms-1 text-muted-foreground">
                                  ({unitLabel})
                                </span>
                              )}
                              {it.scannedBarcode && (
                                <span
                                  className="ms-1.5 font-mono text-[10px] text-muted-foreground"
                                  dir="ltr"
                                >
                                  {it.scannedBarcode}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                              <span className="text-muted-foreground">
                                {t("return.soldQty")}:{" "}
                                <strong className="text-foreground">
                                  {it.quantity}
                                </strong>
                              </span>
                              {(it.returnedQuantity || 0) > 0 && (
                                <span className="text-muted-foreground">
                                  {t("return.previouslyReturned")}:{" "}
                                  <strong className="text-amber-600 dark:text-amber-400">
                                    {it.returnedQuantity}
                                  </strong>
                                </span>
                              )}
                              <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 font-semibold text-emerald-700 dark:text-emerald-400">
                                {t("return.returnableQty")}: {rem}
                              </span>
                              {unitMinor > 0 && (
                                <span className="text-muted-foreground">
                                  <Money minor={unitMinor} />
                                </span>
                              )}
                              <span className="font-semibold text-foreground">
                                <Money minor={it.lineTotalMinor} />
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="py-4 text-center text-xs text-muted-foreground">
              {retSearchHasSearched
                ? t("return.noEligibleSales")
                : t("return.searchEmptyHint")}
            </p>
          )}
        </div>
      </Modal>

      <CameraScannerDialog
        open={retCameraOpen}
        onClose={() => setRetCameraOpen(false)}
        onDetect={(code) => {
          setRetSearchBarcode(code);
          setSelectedReturnMedicine(null);
          void runReturnableSearch({
            barcode: code,
            clearMedicineId: true,
          });
        }}
      />
    </div>
  );
}
