"use client";

import { useState, useTransition } from "react";
import { FiCheckCircle, FiRotateCcw, FiXCircle } from "react-icons/fi";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import FilterSelect from "@/components/shared/filter-select/FilterSelect";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import Money from "@/components/shared/money/Money";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import { useT } from "@/i18n/LocaleProvider";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import { invalidateAfterMutation } from "@/lib/cacheInvalidation";
import { formatDate } from "@/lib/format";
import {
  approveEmployeeAdjustmentAction,
  listEmployeeAdjustmentsAction,
  rejectEmployeeAdjustmentAction,
  reverseEmployeeAdjustmentAction,
} from "@/services/actions/payroll.action";
import { notify } from "@/services/utils/helpers/alerts";
import { safeAction } from "@/services/utils/safeAction";
import type { Paginated } from "@/services/types/api_interface";
import type { EmployeeAdjustment } from "@/services/types/payroll_interface";

export default function StaffApprovalsPanel() {
  const { t, locale } = useT();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("pending_approval");
  const [busy, startTransition] = useTransition();

  const [reasonModal, setReasonModal] = useState<{
    mode: "reject" | "reverse";
    item: EmployeeAdjustment;
  } | null>(null);
  const [reasonText, setReasonText] = useState("");

  const query = useCachedQuery<Paginated<EmployeeAdjustment>>({
    domain: "payroll:adjustments",
    params: { page, status: statusFilter || undefined },
    tags: ["payroll"],
    staleTimeMs: 15_000,
    fetcher: async () => {
      const res = await listEmployeeAdjustmentsAction({
        page,
        limit: 25,
        status: statusFilter || undefined,
      });
      if (!res.ok) return res;
      return { ok: true, data: res.data.data };
    },
  });

  const rows = query.data?.data ?? [];

  const handleApprove = (adj: EmployeeAdjustment) => {
    startTransition(async () => {
      const res = await safeAction(() =>
        approveEmployeeAdjustmentAction(adj._id, {
          collectCashNow: adj.deductionTreatment === "cash_recovery",
        }),
      );
      if (!res.ok) return notify.apiError(res.error);
      invalidateAfterMutation("payroll_mutated");
      query.refetch({ force: true });
      notify.success(t("payroll.adjustmentApproved"));
    });
  };

  const submitReasonAction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reasonModal) return;
    if (reasonText.trim().length < 3) {
      return notify.error(t("validation.reasonMin"));
    }
    startTransition(async () => {
      const res = await safeAction(() =>
        reasonModal.mode === "reject"
          ? rejectEmployeeAdjustmentAction(
              reasonModal.item._id,
              reasonText.trim(),
            )
          : reverseEmployeeAdjustmentAction(
              reasonModal.item._id,
              reasonText.trim(),
            ),
      );
      if (!res.ok) return notify.apiError(res.error);
      invalidateAfterMutation("payroll_mutated");
      query.refetch({ force: true });
      setReasonModal(null);
      setReasonText("");
      notify.success(t("common.saved"));
    });
  };

  const columns: Column<EmployeeAdjustment>[] = [
    {
      key: "date",
      header: t("app.date"),
      cell: (a) => (
        <span className="text-xs">
          {formatDate(a.effectiveDate || a.createdAt || "", locale)}
        </span>
      ),
    },
    {
      key: "employee",
      header: t("shift.employee"),
      cell: (a) => (
        <span className="font-semibold">
          {typeof a.employeeId === "object" ? a.employeeId.fullName : "—"}
        </span>
      ),
    },
    {
      key: "type",
      header: t("supplierLedger.type"),
      cell: (a) => (
        <div className="flex flex-wrap items-center gap-1">
          <StatusBadge value={a.type} />
          {a.deductionTreatment && (
            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px]">
              {t(`payroll.treatment.${a.deductionTreatment}`)}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "amount",
      header: t("shift.amount"),
      cell: (a) => (
        <Money
          minor={a.amountMinor}
          tone={a.type === "bonus" ? "deposit" : "withdrawal"}
        />
      ),
    },
    {
      key: "reason",
      header: t("app.reason"),
      cell: (a) => (
        <span className="text-xs text-muted-foreground">{a.reason}</span>
      ),
    },
    {
      key: "status",
      header: t("app.status"),
      cell: (a) => <StatusBadge value={a.status} />,
    },
    {
      key: "actions",
      header: t("app.actions"),
      align: "end",
      cell: (a) => (
        <div className="flex justify-end gap-1.5">
          {a.status === "pending_approval" && (
            <>
              <AppButton
                size="sm"
                disabled={busy}
                onClick={() => handleApprove(a)}
              >
                <FiCheckCircle className="size-3.5" />
                {t("payroll.approve")}
              </AppButton>
              <AppButton
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setReasonModal({ mode: "reject", item: a });
                  setReasonText("");
                }}
              >
                <FiXCircle className="size-3.5 text-destructive" />
                {t("payroll.reject")}
              </AppButton>
            </>
          )}
          {a.status === "approved" && !a.linkedPayrollPaymentId && (
            <AppButton
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setReasonModal({ mode: "reverse", item: a });
                setReasonText("");
              }}
            >
              <FiRotateCcw className="size-3.5 text-destructive" />
              {t("payroll.reverse")}
            </AppButton>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r._id}
        loading={query.isLoading || busy}
        storageKey="staff-financial-approvals"
        toolbar={
          <FilterSelect
            value={statusFilter}
            onChange={(v) => {
              setPage(1);
              setStatusFilter(v);
            }}
            allLabel={t("app.all")}
            options={[
              {
                value: "pending_approval",
                label: t("status.pending_approval"),
              },
              { value: "approved", label: t("status.approved") },
              { value: "paid", label: t("status.paid") },
              { value: "rejected", label: t("status.rejected") },
              { value: "reversed", label: t("status.reversed") },
            ]}
          />
        }
      />

      <TablePagination meta={query.data?.meta} onPage={setPage} />

      <Modal
        open={Boolean(reasonModal)}
        onClose={() => setReasonModal(null)}
        title={
          reasonModal?.mode === "reject"
            ? t("payroll.rejectTitle")
            : t("payroll.reverseTitle")
        }
      >
        <form onSubmit={submitReasonAction} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("app.reason")} *
            </label>
            <textarea
              rows={3}
              required
              value={reasonText}
              onChange={(e) => setReasonText(e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <AppButton
              type="button"
              variant="ghost"
              onClick={() => setReasonModal(null)}
            >
              {t("common.cancel")}
            </AppButton>
            <AppButton type="submit" variant="destructive" loading={busy}>
              {t("app.confirm")}
            </AppButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
