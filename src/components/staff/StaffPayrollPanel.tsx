"use client";

import { useRef, useState, useTransition } from "react";
import {
  FiDollarSign,
  FiDownload,
  FiEdit2,
  FiFileText,
  FiPlusCircle,
} from "react-icons/fi";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import Money from "@/components/shared/money/Money";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import { useT } from "@/i18n/LocaleProvider";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import { invalidateAfterMutation } from "@/lib/cacheInvalidation";
import { formatDate } from "@/lib/format";
import { makeIdempotencyKey } from "@/lib/idempotency";
import { minorToInput, parseMinor } from "@/lib/money";
import { useAppSelector } from "@/redux/store/hooks";
import {
  createEmployeeAdjustmentAction,
  getEmployeeStatementAction,
  listEmployeePayrollOverviewAction,
  recordPayrollPaymentAction,
  upsertEmployeeSalaryAction,
} from "@/services/actions/payroll.action";
import { notify } from "@/services/utils/helpers/alerts";
import { safeAction } from "@/services/utils/safeAction";
import type {
  DeductionTreatment,
  EmployeeAdjustmentType,
  PaymentMethod,
  SalaryFrequency,
} from "@/services/types/enums";
import type {
  EmployeeFinancialStatement,
  EmployeePayrollOverviewRow,
} from "@/services/types/payroll_interface";

export default function StaffPayrollPanel() {
  const { t, locale } = useT();
  const branches = useAppSelector((s) => s.user.branches);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);
  const [busy, startTransition] = useTransition();

  // Salary Modal
  const [salaryTarget, setSalaryTarget] =
    useState<EmployeePayrollOverviewRow | null>(null);
  const [salaryMajor, setSalaryMajor] = useState("");
  const [salaryFreq, setSalaryFreq] = useState<SalaryFrequency>("monthly");
  const [salaryEffectiveFrom, setSalaryEffectiveFrom] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [salaryNotes, setSalaryNotes] = useState("");

  // Add Adjustment (Bonus / Deduction) Modal
  const [adjTarget, setAdjTarget] =
    useState<EmployeePayrollOverviewRow | null>(null);
  const [adjType, setAdjType] = useState<EmployeeAdjustmentType>("bonus");
  const [adjTreatment, setAdjTreatment] =
    useState<DeductionTreatment>("salary_offset");
  const [adjAmountMajor, setAdjAmountMajor] = useState("");
  const [adjReason, setAdjReason] = useState("");

  // Record Payroll Payout Modal
  const [payTarget, setPayTarget] =
    useState<EmployeePayrollOverviewRow | null>(null);
  const [payStatement, setPayStatement] =
    useState<EmployeeFinancialStatement | null>(null);
  const [payBaseMajor, setPayBaseMajor] = useState("");
  const [payPeriodLabel, setPayPeriodLabel] = useState(() =>
    new Date().toISOString().slice(0, 7),
  );
  const [selectedAdjIds, setSelectedAdjIds] = useState<string[]>([]);
  const [payMethod, setPayMethod] = useState<PaymentMethod>("cash");
  const [payFromDrawer, setPayFromDrawer] = useState(false);
  const [payBranchId, setPayBranchId] = useState(
    selectedBranchId || branches[0]?._id || "",
  );
  const [payNotes, setPayNotes] = useState("");
  const payIdempRef = useRef<string>(makeIdempotencyKey("epay"));

  // Statement Drawer/Modal
  const [statementModal, setStatementModal] =
    useState<EmployeeFinancialStatement | null>(null);

  const query = useCachedQuery<EmployeePayrollOverviewRow[]>({
    domain: "payroll:overview",
    params: {},
    tags: ["payroll"],
    staleTimeMs: 30_000,
    fetcher: async () => {
      const res = await listEmployeePayrollOverviewAction();
      if (!res.ok) return res;
      return { ok: true, data: res.data.data ?? [] };
    },
  });

  const rows = query.data ?? [];

  const openSalaryModal = (row: EmployeePayrollOverviewRow) => {
    setSalaryTarget(row);
    setSalaryMajor(
      row.salaryProfile ? minorToInput(row.salaryProfile.baseSalaryMinor) : "",
    );
    setSalaryFreq(row.salaryProfile?.salaryFrequency ?? "monthly");
    setSalaryEffectiveFrom(new Date().toISOString().slice(0, 10));
    setSalaryNotes(row.salaryProfile?.notes ?? "");
  };

  const submitSalary = (e: React.FormEvent) => {
    e.preventDefault();
    if (!salaryTarget) return;
    const baseSalaryMinor = parseMinor(salaryMajor);
    if (baseSalaryMinor === null || baseSalaryMinor < 0) {
      return notify.error(t("payroll.invalidAmount"));
    }
    startTransition(async () => {
      const res = await safeAction(() =>
        upsertEmployeeSalaryAction(salaryTarget.employee._id, {
          baseSalaryMinor,
          salaryFrequency: salaryFreq,
          effectiveFrom: salaryEffectiveFrom || undefined,
          notes: salaryNotes.trim() || undefined,
        }),
      );
      if (!res.ok) return notify.apiError(res.error);
      invalidateAfterMutation("payroll_mutated");
      query.refetch({ force: true });
      setSalaryTarget(null);
      notify.success(t("common.saved"));
    });
  };

  const openAdjModal = (row: EmployeePayrollOverviewRow) => {
    setAdjTarget(row);
    setAdjType("bonus");
    setAdjTreatment("salary_offset");
    setAdjAmountMajor("");
    setAdjReason("");
  };

  const submitAdj = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjTarget) return;
    const amountMinor = parseMinor(adjAmountMajor) ?? 0;
    if (amountMinor <= 0) return notify.error(t("payroll.invalidAmount"));
    if (adjReason.trim().length < 3) {
      return notify.error(t("validation.reasonMin"));
    }
    startTransition(async () => {
      const res = await safeAction(() =>
        createEmployeeAdjustmentAction({
          employeeId: adjTarget.employee._id,
          type: adjType,
          deductionTreatment: adjType === "deduction" ? adjTreatment : null,
          amountMinor,
          reason: adjReason.trim(),
          idempotencyKey: makeIdempotencyKey("eadj"),
        }),
      );
      if (!res.ok) return notify.apiError(res.error);
      invalidateAfterMutation("payroll_mutated");
      query.refetch({ force: true });
      setAdjTarget(null);
      notify.success(t("payroll.adjustmentSubmitted"));
    });
  };

  const openPayModal = (row: EmployeePayrollOverviewRow) => {
    setPayTarget(row);
    setPayBaseMajor(minorToInput(row.summary.currentBaseSalaryMinor));
    setPayPeriodLabel(new Date().toISOString().slice(0, 7));
    setSelectedAdjIds([]);
    setPayMethod("cash");
    setPayFromDrawer(false);
    setPayBranchId(selectedBranchId || branches[0]?._id || "");
    setPayNotes("");
    payIdempRef.current = makeIdempotencyKey("epay");
    getEmployeeStatementAction(row.employee._id).then((res) => {
      if (res.ok) {
        setPayStatement(res.data.data);
        const autoIds = (res.data.data.adjustments ?? [])
          .filter(
            (a) =>
              a.status === "approved" &&
              a.deductionTreatment !== "cash_recovery",
          )
          .map((a) => a._id);
        setSelectedAdjIds(autoIds);
      }
    });
  };

  const submitPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const baseSalaryComponentMinor = Math.max(0, parseMinor(payBaseMajor) ?? 0);
    if (baseSalaryComponentMinor === 0 && selectedAdjIds.length === 0) {
      return notify.error(t("payroll.invalidAmount"));
    }
    startTransition(async () => {
      const res = await safeAction(() =>
        recordPayrollPaymentAction(payTarget.employee._id, {
          periodLabel: payPeriodLabel.trim() || undefined,
          baseSalaryComponentMinor,
          adjustmentIds: selectedAdjIds,
          paymentMethod: payMethod,
          paidFromDrawer: payFromDrawer && payMethod === "cash",
          branchId: payBranchId || undefined,
          notes: payNotes.trim() || undefined,
          idempotencyKey: payIdempRef.current,
        }),
      );
      if (!res.ok) return notify.apiError(res.error);
      invalidateAfterMutation("payroll_mutated");
      query.refetch({ force: true });
      setPayTarget(null);
      notify.success(t("payroll.paymentRecorded"));
    });
  };

  const openStatement = (employeeId: string) => {
    startTransition(async () => {
      const res = await getEmployeeStatementAction(employeeId);
      if (!res.ok) return notify.apiError(res.error);
      setStatementModal(res.data.data);
    });
  };

  const eligiblePayAdjustments = (payStatement?.adjustments ?? []).filter(
    (a) => a.status === "approved" && a.deductionTreatment !== "cash_recovery",
  );
  const selectedBonusesMinor = eligiblePayAdjustments
    .filter((a) => selectedAdjIds.includes(a._id) && a.type === "bonus")
    .reduce((s, a) => s + a.amountMinor, 0);
  const selectedDeductionsMinor = eligiblePayAdjustments
    .filter((a) => selectedAdjIds.includes(a._id) && a.type === "deduction")
    .reduce((s, a) => s + a.amountMinor, 0);
  const previewNetPayMinor =
    Math.max(0, parseMinor(payBaseMajor) ?? 0) +
    selectedBonusesMinor -
    selectedDeductionsMinor;

  const columns: Column<EmployeePayrollOverviewRow>[] = [
    {
      key: "employee",
      header: t("shift.employee"),
      cell: (r) => (
        <div>
          <p className="font-semibold">{r.employee.fullName}</p>
          <p className="text-xs text-muted-foreground">{r.employee.email}</p>
        </div>
      ),
    },
    {
      key: "baseSalary",
      header: t("payroll.baseSalary"),
      cell: (r) => (
        <div>
          <Money minor={r.summary.currentBaseSalaryMinor} />
          <div className="text-[10px] text-muted-foreground">
            {t(`payroll.freq.${r.summary.salaryFrequency}`)}
          </div>
        </div>
      ),
    },
    {
      key: "bonuses",
      header: t("payroll.approvedBonuses"),
      cell: (r) => (
        <Money minor={r.summary.approvedBonusesMinor} tone="deposit" />
      ),
    },
    {
      key: "deductions",
      header: t("payroll.approvedDeductions"),
      cell: (r) => (
        <Money
          minor={r.summary.approvedSalaryOffsetDeductionsMinor}
          tone="withdrawal"
        />
      ),
    },
    {
      key: "paid",
      header: t("payroll.totalPaid"),
      cell: (r) => <Money minor={r.summary.totalCashPaidMinor} />,
    },
    {
      key: "pending",
      header: t("payroll.pendingCount"),
      cell: (r) =>
        r.summary.pendingApprovalsCount > 0 ? (
          <StatusBadge
            value="pending_approval"
            label={`${r.summary.pendingApprovalsCount}`}
          />
        ) : (
          <span className="text-xs text-muted-foreground">0</span>
        ),
    },
    {
      key: "actions",
      header: t("app.actions"),
      align: "end",
      cell: (r) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          <AppButton
            size="sm"
            variant="outline"
            onClick={() => openSalaryModal(r)}
            title={t("payroll.setSalary")}
          >
            <FiEdit2 className="size-3.5" />
            {t("payroll.setSalary")}
          </AppButton>
          <AppButton
            size="sm"
            variant="outline"
            onClick={() => openAdjModal(r)}
          >
            <FiPlusCircle className="size-3.5" />
            {t("payroll.addAdjustment")}
          </AppButton>
          <AppButton size="sm" onClick={() => openPayModal(r)}>
            <FiDollarSign className="size-3.5" />
            {t("payroll.paySalary")}
          </AppButton>
          <AppButton
            size="sm"
            variant="ghost"
            onClick={() => openStatement(r.employee._id)}
          >
            <FiFileText className="size-3.5 text-main-color" />
          </AppButton>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.employee._id}
        loading={query.isLoading || busy}
        storageKey="staff-payroll-overview"
      />

      {/* Define / Update Salary Modal */}
      <Modal
        open={Boolean(salaryTarget)}
        onClose={() => setSalaryTarget(null)}
        title={`${t("payroll.setSalary")} — ${salaryTarget?.employee.fullName ?? ""}`}
      >
        <form onSubmit={submitSalary} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("payroll.baseSalary")} *
              </label>
              <input
                type="text"
                dir="ltr"
                inputMode="decimal"
                required
                value={salaryMajor}
                onChange={(e) => setSalaryMajor(e.target.value)}
                className="num h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("payroll.frequency")}
              </label>
              <select
                value={salaryFreq}
                onChange={(e) => setSalaryFreq(e.target.value as SalaryFrequency)}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="monthly">{t("payroll.freq.monthly")}</option>
                <option value="weekly">{t("payroll.freq.weekly")}</option>
                <option value="daily">{t("payroll.freq.daily")}</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("payroll.effectiveFrom")}
            </label>
            <input
              type="date"
              value={salaryEffectiveFrom}
              onChange={(e) => setSalaryEffectiveFrom(e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("common.notes")}
            </label>
            <input
              value={salaryNotes}
              onChange={(e) => setSalaryNotes(e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <AppButton
              type="button"
              variant="ghost"
              onClick={() => setSalaryTarget(null)}
            >
              {t("common.cancel")}
            </AppButton>
            <AppButton type="submit" loading={busy}>
              {t("common.save")}
            </AppButton>
          </div>
        </form>
      </Modal>

      {/* Add Bonus / Deduction Modal */}
      <Modal
        open={Boolean(adjTarget)}
        onClose={() => setAdjTarget(null)}
        title={`${t("payroll.addAdjustment")} — ${adjTarget?.employee.fullName ?? ""}`}
      >
        <form onSubmit={submitAdj} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("supplierLedger.type")} *
              </label>
              <select
                value={adjType}
                onChange={(e) =>
                  setAdjType(e.target.value as EmployeeAdjustmentType)
                }
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="bonus">{t("status.bonus")}</option>
                <option value="deduction">{t("status.deduction")}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("shift.amount")} *
              </label>
              <input
                type="text"
                dir="ltr"
                inputMode="decimal"
                required
                value={adjAmountMajor}
                onChange={(e) => setAdjAmountMajor(e.target.value)}
                className="num h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-bold"
              />
            </div>
          </div>

          {adjType === "deduction" && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("payroll.deductionTreatment")}
              </label>
              <select
                value={adjTreatment}
                onChange={(e) =>
                  setAdjTreatment(e.target.value as DeductionTreatment)
                }
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="salary_offset">
                  {t("payroll.treatment.salary_offset")}
                </option>
                <option value="cash_recovery">
                  {t("payroll.treatment.cash_recovery")}
                </option>
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("app.reason")} *
            </label>
            <textarea
              rows={3}
              required
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
            />
          </div>

          <p className="rounded-xl bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-300">
            {t("payroll.pendingApprovalNotice")}
          </p>

          <div className="flex justify-end gap-2">
            <AppButton
              type="button"
              variant="ghost"
              onClick={() => setAdjTarget(null)}
            >
              {t("common.cancel")}
            </AppButton>
            <AppButton type="submit" loading={busy}>
              {t("payroll.submitForApproval")}
            </AppButton>
          </div>
        </form>
      </Modal>

      {/* Record Payroll Payout Modal */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={`${t("payroll.paySalary")} — ${payTarget?.employee.fullName ?? ""}`}
      >
        <form onSubmit={submitPayment} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("payroll.baseSalaryComponent")}
              </label>
              <input
                type="text"
                dir="ltr"
                inputMode="decimal"
                value={payBaseMajor}
                onChange={(e) => setPayBaseMajor(e.target.value)}
                className="num h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("payroll.periodLabel")}
              </label>
              <input
                value={payPeriodLabel}
                onChange={(e) => setPayPeriodLabel(e.target.value)}
                placeholder="2026-06"
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              />
            </div>
          </div>

          {eligiblePayAdjustments.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-border p-3">
              <p className="text-xs font-semibold">
                {t("payroll.includeApprovedAdjustments")}
              </p>
              {eligiblePayAdjustments.map((a) => {
                const checked = selectedAdjIds.includes(a._id);
                return (
                  <label
                    key={a._id}
                    className="flex cursor-pointer items-center justify-between gap-2 text-xs"
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedAdjIds((prev) =>
                            prev.includes(a._id)
                              ? prev.filter((id) => id !== a._id)
                              : [...prev, a._id],
                          )
                        }
                      />
                      <StatusBadge value={a.type} />
                      <span>{a.reason}</span>
                    </span>
                    <Money minor={a.amountMinor} />
                  </label>
                );
              })}
            </div>
          )}

          <div className="rounded-xl border border-main-color/40 bg-main-color/10 p-3 text-xs">
            <div className="flex items-center justify-between font-bold">
              <span>{t("payroll.netCashPayout")}</span>
              <span className="text-base">
                <Money minor={Math.max(0, previewNetPayMinor)} />
              </span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("payment.methods")}
              </label>
              <select
                value={payMethod}
                onChange={(e) => {
                  const next = e.target.value as PaymentMethod;
                  setPayMethod(next);
                  if (next !== "cash") setPayFromDrawer(false);
                }}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="cash">{t("status.cash")}</option>
                <option value="bank_transfer">{t("status.bank_transfer")}</option>
                <option value="wallet">{t("status.wallet")}</option>
              </select>
            </div>
            {payMethod === "cash" && (
              <label className="flex cursor-pointer items-center gap-2 self-end rounded-xl border border-border px-3 py-2.5 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={payFromDrawer}
                  onChange={(e) => setPayFromDrawer(e.target.checked)}
                />
                {t("supplierLedger.payFromDrawer")}
              </label>
            )}
          </div>

          {payFromDrawer && (
            <select
              value={payBranchId}
              onChange={(e) => setPayBranchId(e.target.value)}
              required
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            >
              <option value="">{t("common.select")}</option>
              {branches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("common.notes")}
            </label>
            <input
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <AppButton
              type="button"
              variant="ghost"
              onClick={() => setPayTarget(null)}
            >
              {t("common.cancel")}
            </AppButton>
            <AppButton type="submit" loading={busy}>
              {t("payroll.confirmPayout")}
            </AppButton>
          </div>
        </form>
      </Modal>

      {/* Employee Statement Modal */}
      <Modal
        open={Boolean(statementModal)}
        onClose={() => setStatementModal(null)}
        size="lg"
        title={`${t("payroll.statementTitle")} — ${statementModal?.employee.fullName ?? ""}`}
      >
        {statementModal && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <a
                href={`/api/staff/${statementModal.employee._id}/statement/pdf?lang=${locale}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-semibold hover:bg-muted"
              >
                <FiDownload className="size-3.5" />
                {t("payroll.printStatement")}
              </a>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl border border-border p-3 text-xs">
                <p className="text-muted-foreground">{t("payroll.baseSalary")}</p>
                <p className="mt-1 font-bold">
                  <Money minor={statementModal.summary.currentBaseSalaryMinor} />
                </p>
              </div>
              <div className="rounded-xl border border-border p-3 text-xs">
                <p className="text-muted-foreground">{t("payroll.approvedBonuses")}</p>
                <p className="mt-1 font-bold text-emerald-700 dark:text-emerald-300">
                  <Money minor={statementModal.summary.approvedBonusesMinor} />
                </p>
              </div>
              <div className="rounded-xl border border-border p-3 text-xs">
                <p className="text-muted-foreground">{t("payroll.approvedDeductions")}</p>
                <p className="mt-1 font-bold text-red-700 dark:text-red-300">
                  <Money
                    minor={
                      statementModal.summary.approvedSalaryOffsetDeductionsMinor
                    }
                  />
                </p>
              </div>
              <div className="rounded-xl border border-main-color/40 bg-main-color/10 p-3 text-xs">
                <p className="font-semibold text-main-color">
                  {t("payroll.totalPaid")}
                </p>
                <p className="mt-1 font-bold">
                  <Money minor={statementModal.summary.totalCashPaidMinor} />
                </p>
              </div>
            </div>

            <div className="max-h-60 overflow-auto rounded-xl border border-border">
              <table className="w-full text-xs">
                <thead className="bg-muted text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-start">{t("app.date")}</th>
                    <th className="px-3 py-2 text-start">{t("supplierLedger.ref")}</th>
                    <th className="px-3 py-2 text-end">{t("payroll.baseSalary")}</th>
                    <th className="px-3 py-2 text-end">{t("status.bonus")}</th>
                    <th className="px-3 py-2 text-end">{t("status.deduction")}</th>
                    <th className="px-3 py-2 text-end">{t("payroll.netCashPayout")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {statementModal.payments.map((p) => (
                    <tr key={p._id}>
                      <td className="px-3 py-2">{formatDate(p.paidAt, locale)}</td>
                      <td className="px-3 py-2 font-mono">{p.paymentNumber}</td>
                      <td className="px-3 py-2 text-end">
                        <Money minor={p.baseSalaryComponentMinor} />
                      </td>
                      <td className="px-3 py-2 text-end">
                        <Money minor={p.bonusesComponentMinor} />
                      </td>
                      <td className="px-3 py-2 text-end">
                        <Money minor={p.deductionsOffsetMinor} />
                      </td>
                      <td className="px-3 py-2 text-end font-bold">
                        <Money minor={p.netPaidMinor} />
                      </td>
                    </tr>
                  ))}
                  {statementModal.payments.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-3 py-4 text-center text-muted-foreground">
                        {t("app.noData")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
