"use client";

import { useRef, useState, useTransition } from "react";
import {
  FiDollarSign,
  FiDownload,
  FiPaperclip,
  FiRotateCcw,
  FiUpload,
} from "react-icons/fi";
import Modal from "@/components/shared/modal/Modal";
import Money from "@/components/shared/money/Money";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import AppButton from "@/components/shared/app-button/AppButton";
import SegmentedTabs from "@/components/shared/segmented-tabs/SegmentedTabs";
import { useT } from "@/i18n/LocaleProvider";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import { invalidateAfterMutation } from "@/lib/cacheInvalidation";
import { formatDate, formatDateTime } from "@/lib/format";
import { makeIdempotencyKey } from "@/lib/idempotency";
import { parseMinor } from "@/lib/money";
import { useAppSelector } from "@/redux/store/hooks";
import {
  getSupplierLedgerAction,
  recordSupplierPaymentAction,
  reverseSupplierPaymentAction,
} from "@/services/actions/suppliers.action";
import { notify } from "@/services/utils/helpers/alerts";
import { safeAction } from "@/services/utils/safeAction";
import type { PaymentMethod } from "@/services/types/enums";
import type {
  Supplier,
  SupplierLedgerResponse,
  SupplierPayment,
} from "@/services/types/supplier_interface";

export default function SupplierLedgerModal({
  supplier,
  onClose,
}: {
  supplier: Supplier | null;
  onClose: () => void;
}) {
  const { t, locale } = useT();
  const profile = useAppSelector((s) => s.user.profile);
  const branches = useAppSelector((s) => s.user.branches);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);
  const isOwner = profile?.role === "owner";
  const canPay =
    isOwner || Boolean(profile?.permissions?.canRecordSupplierPayments);

  const [subTab, setSubTab] = useState<"ledger" | "payments">("ledger");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [busy, startTransition] = useTransition();

  // Record Payment form state
  const [payOpen, setPayOpen] = useState(false);
  const [amountMajor, setAmountMajor] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [paidFromDrawer, setPaidFromDrawer] = useState(false);
  const [branchId, setBranchId] = useState(selectedBranchId || branches[0]?._id || "");
  const [notes, setNotes] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const idempotencyRef = useRef<string>(makeIdempotencyKey("spay"));

  // Reverse Payment modal
  const [reverseTarget, setReverseTarget] = useState<SupplierPayment | null>(null);
  const [reverseReason, setReverseReason] = useState("");

  const query = useCachedQuery<SupplierLedgerResponse>({
    domain: "suppliers:ledger",
    params: {
      supplierId: supplier?._id ?? "",
      from: from || undefined,
      to: to || undefined,
      branchId: selectedBranchId || undefined,
    },
    tags: ["supplier-ledger", "suppliers"],
    staleTimeMs: 15_000,
    enabled: Boolean(supplier?._id),
    fetcher: async () => {
      if (!supplier) return { ok: false, error: { message: "No supplier", status: 400 } };
      const res = await getSupplierLedgerAction(supplier._id, {
        page: 1,
        limit: 100,
        from: from || undefined,
        to: to || undefined,
        branchId: selectedBranchId || undefined,
      });
      if (!res.ok) return res;
      return { ok: true, data: res.data.data };
    },
  });

  const ledger = query.data;
  const summary = ledger?.summary;

  const pdfHref = supplier
    ? `/api/suppliers/${supplier._id}/statement/pdf?lang=${locale}${from ? `&from=${encodeURIComponent(from)}` : ""}${to ? `&to=${encodeURIComponent(to)}` : ""}${selectedBranchId ? `&branchId=${encodeURIComponent(selectedBranchId)}` : ""}`
    : "#";

  const openPayModal = () => {
    setAmountMajor("");
    setPaymentMethod("cash");
    setReferenceNumber("");
    setPaidFromDrawer(false);
    setBranchId(selectedBranchId || branches[0]?._id || "");
    setNotes("");
    setReceiptFile(null);
    idempotencyRef.current = makeIdempotencyKey("spay");
    setPayOpen(true);
  };

  const submitPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplier) return;
    const amountMinor = parseMinor(amountMajor) ?? 0;
    if (amountMinor <= 0) {
      return notify.error(t("supplierLedger.amountRequired"));
    }
    if (paidFromDrawer && !branchId) {
      return notify.error(t("schedule.selectBranch"));
    }

    startTransition(async () => {
      let payload: FormData | Parameters<typeof recordSupplierPaymentAction>[1];
      if (receiptFile) {
        const fd = new FormData();
        fd.append("amountMinor", String(amountMinor));
        fd.append("paymentMethod", paymentMethod);
        if (referenceNumber.trim()) fd.append("referenceNumber", referenceNumber.trim());
        fd.append("paidFromDrawer", String(paidFromDrawer && paymentMethod === "cash"));
        if (branchId) fd.append("branchId", branchId);
        if (notes.trim()) fd.append("notes", notes.trim());
        fd.append("idempotencyKey", idempotencyRef.current);
        fd.append("receipt", receiptFile);
        payload = fd;
      } else {
        payload = {
          amountMinor,
          paymentMethod,
          referenceNumber: referenceNumber.trim() || undefined,
          paidFromDrawer: paidFromDrawer && paymentMethod === "cash",
          branchId: branchId || undefined,
          notes: notes.trim() || undefined,
          idempotencyKey: idempotencyRef.current,
        };
      }

      const res = await safeAction(() =>
        recordSupplierPaymentAction(supplier._id, payload),
      );
      if (!res.ok) return notify.apiError(res.error);
      invalidateAfterMutation("supplier_ledger_mutated");
      query.refetch({ force: true });
      setPayOpen(false);
      notify.success(t("supplierLedger.paymentRecorded"));
    });
  };

  const submitReverse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplier || !reverseTarget) return;
    if (reverseReason.trim().length < 3) {
      return notify.error(t("validation.reasonMin"));
    }
    startTransition(async () => {
      const res = await safeAction(() =>
        reverseSupplierPaymentAction(
          supplier._id,
          reverseTarget._id,
          reverseReason.trim(),
        ),
      );
      if (!res.ok) return notify.apiError(res.error);
      invalidateAfterMutation("supplier_ledger_mutated");
      query.refetch({ force: true });
      setReverseTarget(null);
      setReverseReason("");
      notify.success(t("supplierLedger.paymentReversed"));
    });
  };

  return (
    <>
      <Modal
        open={Boolean(supplier)}
        onClose={onClose}
        size="lg"
        title={`${t("supplierLedger.title")} — ${supplier?.name ?? ""}`}
      >
        {supplier && (
          <div className="space-y-4">
            {/* KPI Summary Cards */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl border border-border bg-muted/30 p-3">
                <p className="text-[11px] font-medium text-muted-foreground">
                  {t("supplierLedger.netPurchases")}
                </p>
                <p className="mt-1 text-base font-bold text-foreground">
                  <Money minor={summary?.totalPurchasesMinor ?? 0} />
                </p>
              </div>
              <div className="rounded-xl border border-border bg-muted/30 p-3">
                <p className="text-[11px] font-medium text-muted-foreground">
                  {t("supplierLedger.returnsAndCredits")}
                </p>
                <p className="mt-1 text-base font-bold text-sky-700 dark:text-sky-300">
                  <Money
                    minor={
                      (summary?.totalReturnsMinor ?? 0) +
                      (summary?.totalCreditsMinor ?? 0)
                    }
                  />
                </p>
              </div>
              <div className="rounded-xl border border-border bg-muted/30 p-3">
                <p className="text-[11px] font-medium text-muted-foreground">
                  {t("supplierLedger.totalPaid")}
                </p>
                <p className="mt-1 text-base font-bold text-emerald-700 dark:text-emerald-300">
                  <Money minor={summary?.totalPaidMinor ?? 0} />
                </p>
              </div>
              <div className="rounded-xl border border-main-color/40 bg-main-color/10 p-3">
                <p className="text-[11px] font-semibold text-main-color">
                  {t("supplierLedger.outstandingBalance")}
                </p>
                <p className="mt-1 text-base font-bold text-foreground">
                  <Money minor={summary?.closingBalanceMinor ?? summary?.outstandingPayableMinor ?? 0} />
                </p>
              </div>
            </div>

            {/* Filters + Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <SegmentedTabs
                  value={subTab}
                  onChange={setSubTab}
                  options={[
                    { value: "ledger", label: t("supplierLedger.ledgerTab") },
                    { value: "payments", label: t("supplierLedger.paymentsTab") },
                  ]}
                />
                <input
                  type="date"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  className="h-9 rounded-xl border border-input bg-background px-2.5 text-xs"
                  aria-label="from"
                />
                <input
                  type="date"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  className="h-9 rounded-xl border border-input bg-background px-2.5 text-xs"
                  aria-label="to"
                />
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={pdfHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-semibold hover:bg-muted"
                >
                  <FiDownload className="size-3.5" />
                  {t("supplierLedger.printStatement")}
                </a>
                {canPay && (
                  <AppButton size="sm" onClick={openPayModal}>
                    <FiDollarSign className="size-3.5" />
                    {t("supplierLedger.recordPayment")}
                  </AppButton>
                )}
              </div>
            </div>

            {subTab === "ledger" ? (
              <div className="max-h-96 overflow-auto rounded-xl border border-border">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-muted text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-start">{t("app.date")}</th>
                      <th className="px-3 py-2 text-start">{t("supplierLedger.ref")}</th>
                      <th className="px-3 py-2 text-start">{t("supplierLedger.type")}</th>
                      <th className="px-3 py-2 text-start">{t("app.details")}</th>
                      <th className="px-3 py-2 text-end">{t("supplierLedger.debit")}</th>
                      <th className="px-3 py-2 text-end">{t("supplierLedger.credit")}</th>
                      <th className="px-3 py-2 text-end">{t("supplierLedger.balance")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {query.isLoading ? (
                      <tr>
                        <td colSpan={7} className="px-3 py-6 text-center text-muted-foreground">
                          {t("app.loading")}
                        </td>
                      </tr>
                    ) : !ledger?.data.length ? (
                      <tr>
                        <td colSpan={7} className="px-3 py-6 text-center text-muted-foreground">
                          {t("app.noData")}
                        </td>
                      </tr>
                    ) : (
                      ledger.data.map((row) => (
                        <tr key={row._id} className="hover:bg-muted/30">
                          <td className="px-3 py-2 whitespace-nowrap">
                            {formatDate(row.occurredAt, locale)}
                          </td>
                          <td className="px-3 py-2 font-mono font-semibold whitespace-nowrap">
                            {row.referenceNumber || "—"}
                          </td>
                          <td className="px-3 py-2">
                            <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium">
                              {t(`supplierLedger.type.${row.type}`)}
                            </span>
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-1.5">
                              <span>{row.description || "—"}</span>
                              {row.receiptFileId && (
                                <a
                                  href={`/api/files/${row.receiptFileId}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-main-color hover:underline"
                                  title={t("supplierLedger.viewReceipt")}
                                >
                                  <FiPaperclip className="size-3.5" />
                                </a>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-end font-semibold">
                            {row.debitMinor > 0 ? <Money minor={row.debitMinor} /> : "—"}
                          </td>
                          <td className="px-3 py-2 text-end font-semibold text-emerald-700 dark:text-emerald-300">
                            {row.creditMinor > 0 ? <Money minor={row.creditMinor} /> : "—"}
                          </td>
                          <td className="px-3 py-2 text-end font-bold">
                            <Money minor={row.runningBalanceMinor} />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="max-h-96 overflow-auto rounded-xl border border-border">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-muted text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-start">{t("app.date")}</th>
                      <th className="px-3 py-2 text-start">{t("supplierLedger.ref")}</th>
                      <th className="px-3 py-2 text-start">{t("payment.methods")}</th>
                      <th className="px-3 py-2 text-end">{t("shift.amount")}</th>
                      <th className="px-3 py-2 text-start">{t("app.status")}</th>
                      <th className="px-3 py-2 text-end">{t("app.actions")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {!(ledger?.payments ?? []).length ? (
                      <tr>
                        <td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">
                          {t("app.noData")}
                        </td>
                      </tr>
                    ) : (
                      (ledger?.payments ?? []).map((p) => (
                        <tr key={p._id}>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {formatDateTime(p.paidAt, locale)}
                          </td>
                          <td className="px-3 py-2 font-mono font-semibold">
                            {p.paymentNumber}
                            {p.paidFromDrawer && (
                              <span className="ms-1.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-800 dark:text-amber-300">
                                {t("supplierLedger.fromDrawer")}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            <StatusBadge value={p.paymentMethod} />
                          </td>
                          <td className="px-3 py-2 text-end font-bold">
                            <Money minor={p.amountMinor} />
                          </td>
                          <td className="px-3 py-2">
                            <StatusBadge value={p.status} />
                          </td>
                          <td className="px-3 py-2 text-end">
                            <div className="flex justify-end gap-1.5">
                              {p.receiptFileId && (
                                <a
                                  href={`/api/files/${p.receiptFileId}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-[11px] hover:bg-muted"
                                >
                                  <FiPaperclip className="size-3" />
                                  {t("supplierLedger.viewReceipt")}
                                </a>
                              )}
                              {isOwner && p.status === "active" && (
                                <AppButton
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setReverseTarget(p);
                                    setReverseReason("");
                                  }}
                                >
                                  <FiRotateCcw className="size-3.5 text-destructive" />
                                </AppButton>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Record Supplier Payment Modal */}
      <Modal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title={`${t("supplierLedger.recordPayment")} — ${supplier?.name ?? ""}`}
      >
        <form onSubmit={submitPayment} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("shift.amount")} *
              </label>
              <input
                type="text"
                dir="ltr"
                inputMode="decimal"
                required
                value={amountMajor}
                onChange={(e) => setAmountMajor(e.target.value)}
                placeholder="0.00"
                className="num h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("payment.methods")} *
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => {
                  const next = e.target.value as PaymentMethod;
                  setPaymentMethod(next);
                  if (next !== "cash") setPaidFromDrawer(false);
                }}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="cash">{t("status.cash")}</option>
                <option value="bank_transfer">{t("status.bank_transfer")}</option>
                <option value="wallet">{t("status.wallet")}</option>
                <option value="visa">{t("status.visa")}</option>
              </select>
            </div>
          </div>

          {paymentMethod === "cash" && (
            <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-3">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={paidFromDrawer}
                  onChange={(e) => setPaidFromDrawer(e.target.checked)}
                />
                {t("supplierLedger.payFromDrawer")}
              </label>
              {paidFromDrawer && (
                <select
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  required
                  className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                >
                  <option value="">{t("common.select")}</option>
                  {branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("payment.referenceNumber")} ({t("common.optional")})
            </label>
            <input
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <FiUpload className="size-3.5" />
              {t("supplierLedger.receiptAttachment")} ({t("common.optional")})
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
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <AppButton
              type="button"
              variant="ghost"
              onClick={() => setPayOpen(false)}
            >
              {t("common.cancel")}
            </AppButton>
            <AppButton type="submit" loading={busy}>
              {t("common.save")}
            </AppButton>
          </div>
        </form>
      </Modal>

      {/* Reverse Payment Modal */}
      <Modal
        open={Boolean(reverseTarget)}
        onClose={() => setReverseTarget(null)}
        title={`${t("supplierLedger.reversePayment")} — ${reverseTarget?.paymentNumber ?? ""}`}
      >
        <form onSubmit={submitReverse} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("app.reason")} *
            </label>
            <textarea
              rows={3}
              required
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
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
              {t("supplierLedger.confirmReverse")}
            </AppButton>
          </div>
        </form>
      </Modal>
    </>
  );
}
