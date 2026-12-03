"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  FiCheckCircle,
  FiDownload,
  FiEye,
  FiRotateCcw,
  FiSearch,
  FiShield,
} from "react-icons/fi";
import SegmentedTabs from "@/components/shared/segmented-tabs/SegmentedTabs";
import BarcodeInput from "@/components/shared/barcode-scanner/BarcodeInput";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import SearchInput from "@/components/shared/search-input/SearchInput";
import FilterSelect from "@/components/shared/filter-select/FilterSelect";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import Money from "@/components/shared/money/Money";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import { useT } from "@/i18n/LocaleProvider";
import { formatDateTime } from "@/lib/format";
import { useAppSelector } from "@/redux/store/hooks";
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
import type { Paginated } from "@/services/types/api_interface";
import type { PaymentMethod, ReturnCondition } from "@/services/types/enums";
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

  const [tab, setTab] = useState<"invoices" | "returns" | "inspections">("invoices");
  const [sales, setSales] = useState(initialSales);
  const [returns, setReturns] = useState(initialReturns);
  const [inspections, setInspections] = useState<ReturnInspectionRow[]>([]);
  const [page, setPage] = useState(1);
  const [retPage, setRetPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [pending, startTransition] = useTransition();
  const first = useRef(true);

  const [detail, setDetail] = useState<SaleInvoice | null>(null);
  const [returnTarget, setReturnTarget] = useState<SaleInvoice | null>(null);
  const [returnLines, setReturnLines] = useState<
    Record<string, { qty: number; condition: ReturnCondition }>
  >({});
  const [returnReason, setReturnReason] = useState("");
  const [refundMethod, setRefundMethod] = useState<
    PaymentMethod | "customer_credit"
  >("cash");
  const [refundOverrideReason, setRefundOverrideReason] = useState("");
  const [submittingReturn, startReturn] = useTransition();

  // Search Returnable Sales Modal (by Barcode / Medicine Name / Invoice # / Phone / Date)
  const [returnSearchOpen, setReturnSearchOpen] = useState(false);
  const [retSearchBarcode, setRetSearchBarcode] = useState("");
  const [retSearchMedicine, setRetSearchMedicine] = useState("");
  const [retSearchInvoice, setRetSearchInvoice] = useState("");
  const [retSearchPhone, setRetSearchPhone] = useState("");
  const [retSearchLoading, setRetSearchLoading] = useState(false);
  const [retSearchMatches, setRetSearchMatches] = useState<
    ReturnableSaleMatch[]
  >([]);

  // Verified Return Modal (by Invoice # + Customer Phone)
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [verifyInvoiceNum, setVerifyInvoiceNum] = useState("");
  const [verifyPhone, setVerifyPhone] = useState("");
  const [verifying, setVerifying] = useState(false);

  const refreshSales = (nextPage = page) => {
    startTransition(async () => {
      const res = await getSalesAction({
        page: nextPage,
        limit: 25,
        search: search || undefined,
        status: statusFilter || undefined,
        branchId: selectedBranchId || undefined,
      });
      if (res.ok) setSales(res.data.data);
      else notify.apiError(res.error);
    });
  };

  const refreshReturns = (nextPage = retPage) => {
    startTransition(async () => {
      const res = await getSalesReturnsAction({
        page: nextPage,
        limit: 25,
        branchId: selectedBranchId || undefined,
      });
      if (res.ok) setReturns(res.data.data);
      else notify.apiError(res.error);
    });
  };

  const refreshInspections = () => {
    startTransition(async () => {
      const res = await getReturnInspectionsAction({
        branchId: selectedBranchId || undefined,
      });
      if (res.ok) setInspections(res.data.data ?? []);
      else notify.apiError(res.error);
    });
  };

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    refreshSales(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, search, statusFilter, selectedBranchId]);

  useEffect(() => {
    if (tab === "returns") refreshReturns(retPage);
    if (tab === "inspections") refreshInspections();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, retPage, selectedBranchId]);

  const handleVerifyInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyInvoiceNum.trim()) return;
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
      const map: Record<string, { qty: number; condition: ReturnCondition }> = {};
      for (const it of verified.returnableItems ?? []) {
        map[it.salesInvoiceItemId] = { qty: 0, condition: "sellable" };
      }
      setReturnLines(map);
      setReturnReason("");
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
          unitPriceMinor: ri.unitSellingPriceMinor,
          discountMinor: 0,
          lineTotalMinor: ri.lineTotalMinor,
        })),
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleResolveInspection = (
    id: string,
    outcome: "restocked_sellable" | "damaged" | "expired" | "opened",
  ) => {
    startTransition(async () => {
      const res = await resolveReturnInspectionAction(id, { outcome });
      if (!res.ok) return notify.apiError(res.error);
      notify.success(t("return.inspectionResolved"));
      refreshInspections();
    });
  };

  const openDetail = (id: string) => {
    startTransition(async () => {
      const res = await getSaleAction(id);
      if (res.ok) setDetail(res.data.data);
      else notify.apiError(res.error);
    });
  };

  const openReturnModal = (id: string) => {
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

  const runReturnableSearch = async (overrideBarcode?: string) => {
    const bc = (overrideBarcode ?? retSearchBarcode).trim();
    const med = retSearchMedicine.trim();
    const inv = retSearchInvoice.trim();
    const phone = retSearchPhone.trim();
    if (!bc && !med && !inv && !phone) {
      notify.error(t("return.searchCriteriaRequired"));
      return;
    }
    setRetSearchLoading(true);
    try {
      const res = await searchReturnableSalesAction({
        barcode: bc || undefined,
        medicineName: med || undefined,
        invoiceNumber: inv || undefined,
        customerPhone: phone || undefined,
        branchId: selectedBranchId || undefined,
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

    startReturn(async () => {
      const res = await createSalesReturnAction({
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
      });
      if (!res.ok) return notify.apiError(res.error);
      notify.success(t("return.success"));
      setReturnTarget(null);
      refreshSales();
      refreshReturns(1);
    });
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
    <div className="space-y-4 p-4 lg:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedTabs
          value={tab}
          onChange={setTab}
          options={[
            { value: "invoices", label: t("sales.invoicesTab") },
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
          <DataTable
            columns={saleColumns}
            rows={sales.data}
            rowKey={(r) => r._id}
            loading={pending}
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
      ) : tab === "returns" ? (
        <div className="space-y-4">
          <DataTable
            columns={returnColumns}
            rows={returns.data}
            rowKey={(r) => r._id}
            loading={pending}
            storageKey="sales-returns"
          />
          <TablePagination meta={returns.meta} onPage={setRetPage} />
        </div>
      ) : (
        <div className="space-y-4">
          <DataTable
            columns={inspectionColumns}
            rows={inspections}
            rowKey={(r) => r._id}
            loading={pending}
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
              <div>
                <div className="font-bold">
                  {detail.branch?.name} · {detail.cashier?.fullName}
                </div>
                <div className="text-muted-foreground">
                  {formatDateTime(detail.soldAt, locale)}
                </div>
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
        onClose={() => setReturnTarget(null)}
        title={`${t("return.title")} — ${returnTarget?.invoiceNumber ?? ""}`}
        size="lg"
      >
        {returnTarget && (
          <form onSubmit={submitReturn} className="space-y-4">
            <div className="space-y-2">
              {returnTarget.items?.map((it) => {
                const maxQty = it.quantity - (it.returnedQuantity || 0);
                if (maxQty <= 0) return null;
                const st = returnLines[it._id] ?? {
                  qty: 0,
                  condition: "sellable" as ReturnCondition,
                };
                return (
                  <div
                    key={it._id}
                    className="grid grid-cols-1 items-center gap-2 rounded-xl border border-border p-3 text-xs sm:grid-cols-12"
                  >
                    <div className="sm:col-span-5">
                      <div className="font-bold">{it.medicineName}</div>
                      <div className="text-muted-foreground">
                        {t("return.returnableQty")}: {maxQty}
                        {(it.stripsPerPackSnapshot ?? 1) >= 2
                          ? ` ${t("packaging.stripsTotal")} (${it.saleUnit === "strip" ? t("packaging.stripUnit") : t("packaging.packUnit")})`
                          : ""}
                      </div>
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
                              condition: e.target.value as ReturnCondition,
                            },
                          }))
                        }
                        className="h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs"
                      >
                        <option value="sellable">{t("return.sellable")}</option>
                        <option value="damaged">{t("return.damaged")}</option>
                        <option value="expired">{t("return.expired")}</option>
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

            {/* Refund Payment Method Selection */}
            <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold">
                  {t("return.refundMethod")} *
                </span>
                <span className="text-muted-foreground">
                  {t("return.originalMethod")}:{" "}
                  <strong>{t(`status.${returnTarget.paymentMethod}`)}</strong>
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

            <div className="flex justify-end gap-2">
              <AppButton
                type="button"
                variant="outline"
                onClick={() => setReturnTarget(null)}
              >
                {t("app.cancel")}
              </AppButton>
              <AppButton type="submit" loading={submittingReturn}>
                {t("return.processReturn")}
              </AppButton>
            </div>
          </form>
        )}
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

      {/* Search Historical Sales by Barcode / Medicine / Invoice / Phone */}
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
              onChange={setRetSearchBarcode}
              clearOnScan={false}
              onScan={(code) => {
                setRetSearchBarcode(code);
                void runReturnableSearch(code);
              }}
              placeholder={t("return.scanBarcodePlaceholder")}
              loading={retSearchLoading}
            />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                value={retSearchMedicine}
                onChange={(e) => setRetSearchMedicine(e.target.value)}
                placeholder={t("pos.medicine")}
                className="h-9 rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
              />
              <input
                value={retSearchInvoice}
                onChange={(e) => setRetSearchInvoice(e.target.value)}
                placeholder={t("purchase.invoiceNumber")}
                className="h-9 rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
              />
              <input
                dir="ltr"
                value={retSearchPhone}
                onChange={(e) => setRetSearchPhone(e.target.value)}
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
            <div className="max-h-80 space-y-2 overflow-y-auto">
              {retSearchMatches.map((m) => (
                <div
                  key={m.invoice._id}
                  className="rounded-xl border border-border bg-muted/20 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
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
                    <div className="flex items-center gap-2">
                      <StatusBadge value={m.invoice.paymentMethod} />
                      <Money minor={m.invoice.totalMinor} />
                      <AppButton
                        size="sm"
                        onClick={() => {
                          setReturnSearchOpen(false);
                          openReturnModal(m.invoice._id);
                        }}
                      >
                        <FiRotateCcw className="size-3.5" />
                        {t("return.processReturn")}
                      </AppButton>
                    </div>
                  </div>
                  {m.matchedItems?.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5 border-t border-border pt-2">
                      {m.matchedItems.map((it) => (
                        <span
                          key={it._id}
                          className="rounded-lg bg-background px-2 py-0.5 text-[11px] font-medium"
                        >
                          {it.medicineName} ×{" "}
                          {it.quantity - (it.returnedQuantity || 0)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="py-4 text-center text-xs text-muted-foreground">
              {t("return.searchEmptyHint")}
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
}
