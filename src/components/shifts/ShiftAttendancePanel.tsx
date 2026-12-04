"use client";

import { useState, useTransition } from "react";
import { FiCheckCircle } from "react-icons/fi";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import FilterSelect from "@/components/shared/filter-select/FilterSelect";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import { useT } from "@/i18n/LocaleProvider";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import { invalidateAfterMutation } from "@/lib/cacheInvalidation";
import { formatDateTime } from "@/lib/format";
import { useAppSelector } from "@/redux/store/hooks";
import {
  excuseShiftAttendanceAction,
  listShiftAttendanceAction,
} from "@/services/actions/shifts.action";
import { notify } from "@/services/utils/helpers/alerts";
import { safeAction } from "@/services/utils/safeAction";
import type { Paginated } from "@/services/types/api_interface";
import type { ShiftAttendanceRecord } from "@/services/types/shift_interface";

export default function ShiftAttendancePanel({ isOwner }: { isOwner: boolean }) {
  const { t, locale } = useT();
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);
  const [page, setPage] = useState(1);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [statusFilter, setStatusFilter] = useState("");
  const [excuseTarget, setExcuseTarget] =
    useState<ShiftAttendanceRecord | null>(null);
  const [excuseReason, setExcuseReason] = useState("");
  const [saving, startSave] = useTransition();

  const query = useCachedQuery<Paginated<ShiftAttendanceRecord>>({
    domain: "shifts:attendance",
    params: {
      page,
      date: date || undefined,
      status: statusFilter || undefined,
      branchId: selectedBranchId || "all",
    },
    tags: ["attendance", "shifts"],
    staleTimeMs: 20_000,
    fetcher: async () => {
      const res = await listShiftAttendanceAction({
        page,
        limit: 25,
        date: date || undefined,
        status: statusFilter || undefined,
        branchId: selectedBranchId || undefined,
      });
      if (!res.ok) return res;
      return { ok: true, data: res.data.data };
    },
  });

  const rows = query.data?.data ?? [];

  const submitExcuse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!excuseTarget) return;
    if (excuseReason.trim().length < 3) {
      return notify.error(t("validation.reasonMin"));
    }
    startSave(async () => {
      const res = await safeAction(() =>
        excuseShiftAttendanceAction(excuseTarget._id, excuseReason.trim()),
      );
      if (!res.ok) return notify.apiError(res.error);
      invalidateAfterMutation("shift_schedule_mutated");
      query.refetch({ force: true });
      setExcuseTarget(null);
      setExcuseReason("");
      notify.success(t("common.saved"));
    });
  };

  const columns: Column<ShiftAttendanceRecord>[] = [
    {
      key: "date",
      header: t("app.date"),
      cell: (r) => (
        <span className="font-mono text-xs font-semibold">{r.businessDate}</span>
      ),
    },
    {
      key: "employee",
      header: t("shift.employee"),
      cell: (r) => (
        <div>
          <p className="font-semibold">
            {typeof r.employeeId === "object" ? r.employeeId.fullName : "—"}
          </p>
          <p className="text-xs text-muted-foreground">
            {typeof r.branchId === "object" ? r.branchId.name : "—"} ·{" "}
            {r.scheduleNameSnapshot || "—"}
          </p>
        </div>
      ),
    },
    {
      key: "scheduled",
      header: t("attendance.scheduledTime"),
      cell: (r) => (
        <span className="text-xs">
          {formatDateTime(r.scheduledStartAt, locale)}
        </span>
      ),
    },
    {
      key: "actual",
      header: t("attendance.actualStart"),
      cell: (r) =>
        r.actualOpenedAt ? (
          <span className="text-xs">
            {formatDateTime(r.actualOpenedAt, locale)}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: "delay",
      header: t("attendance.delay"),
      cell: (r) =>
        r.delayMinutes > 0 ? (
          <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-300">
            {r.delayMinutes} {t("attendance.minutesShort")}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">0</span>
        ),
    },
    {
      key: "status",
      header: t("common.status"),
      cell: (r) => (
        <div className="space-y-0.5">
          <StatusBadge value={r.status} />
          {r.excusedReason && (
            <p className="max-w-[180px] truncate text-[10px] text-muted-foreground">
              {r.excusedReason}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "actions",
      header: t("common.actions"),
      align: "end",
      cell: (r) =>
        isOwner && (r.status === "late" || r.status === "missed") ? (
          <AppButton
            size="sm"
            variant="outline"
            onClick={() => {
              setExcuseTarget(r);
              setExcuseReason("");
            }}
          >
            <FiCheckCircle className="size-3.5" />
            {t("attendance.excuse")}
          </AppButton>
        ) : null,
    },
  ];

  return (
    <div className="space-y-4">
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r._id}
        loading={query.isLoading}
        storageKey="shift-attendance"
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={date}
              onChange={(e) => {
                setPage(1);
                setDate(e.target.value);
              }}
              className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
            />
            <FilterSelect
              value={statusFilter}
              onChange={(v) => {
                setPage(1);
                setStatusFilter(v);
              }}
              allLabel={t("app.all")}
              options={[
                { value: "not_started", label: t("status.not_started") },
                { value: "on_time", label: t("status.on_time") },
                { value: "late", label: t("status.late") },
                { value: "missed", label: t("status.missed") },
                { value: "excused", label: t("status.excused") },
              ]}
            />
          </div>
        }
      />

      <TablePagination meta={query.data?.meta} onPage={setPage} />

      <Modal
        open={Boolean(excuseTarget)}
        onClose={() => setExcuseTarget(null)}
        title={t("attendance.excuseTitle")}
      >
        <form onSubmit={submitExcuse} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("app.reason")} *
            </label>
            <textarea
              rows={3}
              required
              value={excuseReason}
              onChange={(e) => setExcuseReason(e.target.value)}
              placeholder={t("attendance.excusePlaceholder")}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <AppButton
              type="button"
              variant="ghost"
              onClick={() => setExcuseTarget(null)}
            >
              {t("common.cancel")}
            </AppButton>
            <AppButton type="submit" loading={saving}>
              {t("common.save")}
            </AppButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
