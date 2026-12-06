"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { FiCheckCircle, FiPlus, FiSearch, FiSlash } from "react-icons/fi";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import Money from "@/components/shared/money/Money";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import ReasonDialog from "@/components/shared/modal/ReasonDialog";
import UnconfirmedTransactionAlert from "@/components/network/UnconfirmedTransactionAlert";
import DraftRecoveryBanner from "@/components/shared/draft/DraftRecoveryBanner";
import DraftStatusBadge from "@/components/shared/draft/DraftStatusBadge";
import { useT } from "@/i18n/LocaleProvider";
import { useAutoSaveDraft } from "@/hooks/useAutoSaveDraft";
import { useTransactionGuard } from "@/hooks/useTransactionGuard";
import { invalidateAfterMutation } from "@/lib/cacheInvalidation";
import { formatDate, formatDateTime } from "@/lib/format";
import { makeIdempotencyKey } from "@/lib/idempotency";
import { useAppSelector } from "@/redux/store/hooks";
import {
  approvePurchaseReturnAction,
  createPurchaseReturnAction,
  getPurchaseReturnsAction,
  getSupplierCreditsAction,
  rejectPurchaseReturnAction,
  verifyPurchaseReturnAction,
} from "@/services/actions/purchases.action";
import { confirmDialog, notify } from "@/services/utils/helpers/alerts";
import { isConnectivityError } from "@/services/utils/httpError";
import { safeAction } from "@/services/utils/safeAction";
import type { Paginated } from "@/services/types/api_interface";
import type {
  PurchaseReturn,
  SupplierCredit,
  VerifiedPurchaseReturn,
} from "@/services/purchases/purchaseReturns.service";

const EMPTY_PAGINATED = <T,>(): Paginated<T> => ({
  count: 0,
  data: [],
  meta: { page: 1, limit: 25, total: 0, totalPages: 1 },
});

export default function PurchaseReturnsPanel({
  view,
  canApprove,
}: {
  view: "returns" | "credits";
  canApprove: boolean;
}) {
  const { t, locale } = useT();
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);
  const prTxGuard = useTransactionGuard("purchase_return");
  const prKeyRef = useRef<string>(makeIdempotencyKey("pr"));
  const [returnsData, setReturnsData] =
    useState<Paginated<PurchaseReturn>>(EMPTY_PAGINATED);
  const [creditsData, setCreditsData] =
    useState<Paginated<SupplierCredit>>(EMPTY_PAGINATED);
  const [page, setPage] = useState(1);
  const [creditPage, setCreditPage] = useState(1);
  const [pending, startTransition] = useTransition();

  const [rejectTarget, setRejectTarget] = useState<PurchaseReturn | null>(null);

  // Create Purchase Return Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState<VerifiedPurchaseReturn | null>(null);
  const [returnQtys, setReturnQtys] = useState<Record<string, number>>({});
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const prDraft = useAutoSaveDraft({
    formType: "purchase_return",
    draftId: "new",
    branchId: selectedBranchId || null,
    data: { invoiceNumber, returnQtys, reason },
    isDirty:
      Boolean(invoiceNumber.trim()) ||
      Boolean(reason.trim()) ||
      Object.values(returnQtys).some((q) => q > 0),
    enabled: createOpen,
    onRestore: (saved) => {
      if (typeof saved.invoiceNumber === "string")
        setInvoiceNumber(saved.invoiceNumber);
      if (saved.returnQtys && typeof saved.returnQtys === "object")
        setReturnQtys(saved.returnQtys);
      if (typeof saved.reason === "string") setReason(saved.reason);
    },
  });

  const loadReturns = (nextPage = page) => {
    startTransition(async () => {
      const res = await getPurchaseReturnsAction({
        page: nextPage,
        limit: 25,
        branchId: selectedBranchId || undefined,
      });
      if (res.ok) setReturnsData(res.data.data);
      else notify.apiError(res.error);
    });
  };

  const loadCredits = (nextPage = creditPage) => {
    startTransition(async () => {
      const res = await getSupplierCreditsAction({
        page: nextPage,
        limit: 25,
        branchId: selectedBranchId || undefined,
      });
      if (res.ok) setCreditsData(res.data.data);
      else notify.apiError(res.error);
    });
  };

  useEffect(() => {
    if (view === "returns") loadReturns(page);
    if (view === "credits") loadCredits(creditPage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, page, creditPage, selectedBranchId]);

  const resetModal = () => {
    setInvoiceNumber("");
    setVerified(null);
    setReturnQtys({});
    setReason("");
    prKeyRef.current = makeIdempotencyKey("pr");
    prTxGuard.clearUnconfirmed();
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoiceNumber.trim()) return;
    setVerifying(true);
    try {
      const res = await safeAction(() =>
        verifyPurchaseReturnAction({
          invoiceNumber: invoiceNumber.trim(),
        }),
      );
      if (!res.ok) return notify.apiError(res.error);
      setVerified(res.data.data);
      const map: Record<string, number> = {};
      for (const it of res.data.data.returnableItems ?? []) {
        map[it.purchaseInvoiceItemId] = 0;
      }
      setReturnQtys(map);
      prKeyRef.current = makeIdempotencyKey("pr");
      prTxGuard.clearUnconfirmed();
    } finally {
      setVerifying(false);
    }
  };

  const handleSubmitReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verified || prTxGuard.isUnconfirmed) return;
    const chosen = Object.entries(returnQtys)
      .filter(([, q]) => q > 0)
      .map(([purchaseInvoiceItemId, quantity]) => ({
        purchaseInvoiceItemId,
        quantity,
      }));
    if (!chosen.length) {
      notify.error(t("return.selectAtLeastOne"));
      return;
    }
    setSubmitting(true);
    try {
      const idempotencyKey = prKeyRef.current;
      const res = await safeAction(() =>
        createPurchaseReturnAction({
          purchaseInvoiceId: verified.invoice._id,
          items: chosen,
          reason: reason.trim(),
          idempotencyKey,
        }),
      );
      if (!res.ok) {
        if (isConnectivityError(res.error)) {
          prTxGuard.markUnconfirmed(idempotencyKey);
          return;
        }
        return notify.apiError(res.error, { isCriticalMutation: true });
      }
      prTxGuard.clearUnconfirmed();
      prDraft.clearDraftOnSuccess();
      notify.success(t("purchaseReturn.createdSuccess"));
      invalidateAfterMutation("purchase_return_mutated");
      setCreateOpen(false);
      resetModal();
      loadReturns(1);
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (pr: PurchaseReturn) => {
    const ok = await confirmDialog({
      title: pr.returnNumber,
      text: t("purchaseReturn.confirmApprove"),
      confirmText: t("app.confirm"),
      cancelText: t("app.cancel"),
      danger: false,
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await approvePurchaseReturnAction(pr._id);
      if (!res.ok) return notify.apiError(res.error);
      notify.success(t("purchaseReturn.approvedSuccess"));
      invalidateAfterMutation("purchase_return_mutated");
      loadReturns();
    });
  };

  const handleRejectConfirm = async (rejectReason: string) => {
    if (!rejectTarget) return;
    const res = await rejectPurchaseReturnAction(rejectTarget._id, rejectReason);
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("app.updatedSuccess"));
    invalidateAfterMutation("purchase_return_mutated");
    setRejectTarget(null);
    loadReturns();
  };

  const returnColumns: Column<PurchaseReturn>[] = [
    {
      key: "returnNumber",
      header: t("purchaseReturn.returnNumber"),
      cell: (r) => <span className="font-mono font-semibold">{r.returnNumber}</span>,
    },
    {
      key: "invoice",
      header: t("purchase.invoiceNumber"),
      cell: (r) => (
        <span className="font-mono text-xs">
          {r.purchaseInvoiceId?.invoiceNumber || "—"}
        </span>
      ),
    },
    {
      key: "supplier",
      header: t("purchase.supplier"),
      cell: (r) => r.supplierId?.name || "—",
    },
    {
      key: "branch",
      header: t("purchase.branch"),
      cell: (r) => r.branchId?.name || "—",
    },
    {
      key: "total",
      header: t("pos.lineTotal"),
      cell: (r) => <Money minor={r.totalAmountMinor} />,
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
      cell: (r) =>
        canApprove && r.status === "pending_approval" ? (
          <div className="flex justify-end gap-1.5">
            <AppButton size="sm" onClick={() => handleApprove(r)}>
              <FiCheckCircle className="size-3.5" />
              {t("app.confirm")}
            </AppButton>
            <AppButton
              size="sm"
              variant="outline"
              onClick={() => setRejectTarget(r)}
            >
              <FiSlash className="size-3.5 text-amber-600" />
            </AppButton>
          </div>
        ) : null,
    },
  ];

  const creditColumns: Column<SupplierCredit>[] = [
    {
      key: "creditNumber",
      header: t("purchaseReturn.creditNumber"),
      cell: (c) => <span className="font-mono font-semibold">{c.creditNumber}</span>,
    },
    {
      key: "supplier",
      header: t("purchase.supplier"),
      cell: (c) => c.supplierId?.name || "—",
    },
    {
      key: "branch",
      header: t("purchase.branch"),
      cell: (c) => c.branchId?.name || "—",
    },
    {
      key: "purchaseReturn",
      header: t("purchaseReturn.returnNumber"),
      cell: (c) => (
        <span className="font-mono text-xs">
          {c.purchaseReturnId?.returnNumber || "—"}
        </span>
      ),
    },
    {
      key: "amount",
      header: t("pos.lineTotal"),
      cell: (c) => <Money minor={c.amountMinor} tone="deposit" />,
    },
    {
      key: "status",
      header: t("app.status"),
      cell: (c) => <StatusBadge value={c.status} />,
    },
    {
      key: "createdAt",
      header: t("app.date"),
      cell: (c) => (
        <span className="text-xs">
          {c.createdAt ? formatDateTime(c.createdAt, locale) : "—"}
        </span>
      ),
    },
  ];

  if (view === "credits") {
    return (
      <div className="space-y-4">
        <DataTable
          columns={creditColumns}
          rows={creditsData.data}
          rowKey={(r) => r._id}
          loading={pending}
          storageKey="supplier-credits-list"
        />
        <TablePagination meta={creditsData.meta} onPage={setCreditPage} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <AppButton
          onClick={() => {
            resetModal();
            setCreateOpen(true);
          }}
        >
          <FiPlus className="size-4" />
          {t("purchaseReturn.newReturn")}
        </AppButton>
      </div>

      <DataTable
        columns={returnColumns}
        rows={returnsData.data}
        rowKey={(r) => r._id}
        loading={pending}
        storageKey="purchase-returns-list"
      />
      <TablePagination meta={returnsData.meta} onPage={setPage} />

      <Modal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          resetModal();
        }}
        title={t("purchaseReturn.newReturn")}
        size="lg"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <DraftRecoveryBanner draft={prDraft} className="flex-1" />
          <DraftStatusBadge status={prDraft.status} />
        </div>
        {!verified ? (
          <form onSubmit={handleVerify} className="space-y-4">
            <p className="text-xs text-muted-foreground">
              {t("purchaseReturn.verifyInvoice")}
            </p>
            <input
              required
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              placeholder={t("purchase.invoiceNumber")}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-ring"
            />
            <div className="flex justify-end gap-2">
              <AppButton
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                {t("app.cancel")}
              </AppButton>
              <AppButton type="submit" loading={verifying}>
                <FiSearch className="size-4" />
                {t("return.verifyBtn")}
              </AppButton>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmitReturn} className="space-y-4">
            <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs">
              <div className="font-bold">
                {verified.invoice.invoiceNumber} ·{" "}
                {verified.invoice.supplierId?.name}
              </div>
              <div className="text-muted-foreground">
                {verified.invoice.branchId?.name} ·{" "}
                {formatDate(verified.invoice.invoiceDate, locale)}
              </div>
            </div>

            <div className="max-h-72 space-y-2 overflow-y-auto">
              {verified.returnableItems.map((it) => (
                <div
                  key={it.purchaseInvoiceItemId}
                  className="grid grid-cols-1 items-center gap-2 rounded-xl border border-border p-3 text-xs sm:grid-cols-12"
                >
                  <div className="sm:col-span-7">
                    <div className="font-bold">{it.medicineName}</div>
                    <div className="text-muted-foreground">
                      {t("purchase.batchNumber")}: {it.batchNumber} ·{" "}
                      {t("purchaseReturn.batchRemaining")}:{" "}
                      {it.batchRemainingQuantity} ·{" "}
                      {t("purchaseReturn.maxReturnable")}: {it.maxReturnable}
                    </div>
                  </div>
                  <div className="sm:col-span-2 text-end">
                    <Money minor={it.unitCostMinor} />
                  </div>
                  <div className="sm:col-span-3">
                    <input
                      type="number"
                      min={0}
                      max={it.maxReturnable}
                      disabled={it.maxReturnable <= 0}
                      value={returnQtys[it.purchaseInvoiceItemId] ?? 0}
                      onChange={(e) =>
                        setReturnQtys((prev) => ({
                          ...prev,
                          [it.purchaseInvoiceItemId]: Math.min(
                            it.maxReturnable,
                            Math.max(0, Number(e.target.value) || 0),
                          ),
                        }))
                      }
                      className="num h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>

            <input
              required
              minLength={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={`${t("return.reason")} *`}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-ring"
            />

            {prTxGuard.isUnconfirmed && (
              <UnconfirmedTransactionAlert
                verifying={prTxGuard.verifying}
                onVerify={() =>
                  void prTxGuard.verify({
                    onAlreadyCompleted: () => {
                      invalidateAfterMutation("purchase_return_mutated");
                      setCreateOpen(false);
                      resetModal();
                      loadReturns(1);
                    },
                  })
                }
                onDismiss={prTxGuard.clearUnconfirmed}
              />
            )}

            <div className="flex justify-end gap-2">
              <AppButton
                type="button"
                variant="outline"
                onClick={() => {
                  prTxGuard.clearUnconfirmed();
                  setVerified(null);
                }}
              >
                {t("app.back")}
              </AppButton>
              <AppButton
                type="submit"
                loading={submitting}
                disabled={prTxGuard.isUnconfirmed}
              >
                {t("app.create")}
              </AppButton>
            </div>
          </form>
        )}
      </Modal>

      <ReasonDialog
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        title={`${t("purchase.rejectInvoice")} — ${rejectTarget?.returnNumber ?? ""}`}
        label={t("purchaseReturn.rejectReason")}
        confirmText={t("app.confirm")}
        onConfirm={handleRejectConfirm}
      />
    </div>
  );
}
