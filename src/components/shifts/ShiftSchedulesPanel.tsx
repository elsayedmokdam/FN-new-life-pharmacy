"use client";

import { useEffect, useState, useTransition } from "react";
import { FiEdit2, FiMoon, FiPlus, FiPower } from "react-icons/fi";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import { useT } from "@/i18n/LocaleProvider";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import { invalidateAfterMutation } from "@/lib/cacheInvalidation";
import { useAppSelector } from "@/redux/store/hooks";
import {
  createShiftScheduleAction,
  listShiftSchedulesAction,
  updateShiftScheduleAction,
} from "@/services/actions/shifts.action";
import { getStaffListAction } from "@/services/actions/staff.action";
import { notify } from "@/services/utils/helpers/alerts";
import { safeAction } from "@/services/utils/safeAction";
import type { Paginated } from "@/services/types/api_interface";
import type { ShiftSchedule } from "@/services/types/shift_interface";
import type { StaffMember } from "@/services/types/staff_interface";

const WEEKDAY_KEYS = [
  "weekday.sun",
  "weekday.mon",
  "weekday.tue",
  "weekday.wed",
  "weekday.thu",
  "weekday.fri",
  "weekday.sat",
] as const;

export default function ShiftSchedulesPanel() {
  const { t } = useT();
  const branches = useAppSelector((s) => s.user.branches);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);
  const [page, setPage] = useState(1);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ShiftSchedule | null>(null);
  const [saving, startSave] = useTransition();

  const [branchId, setBranchId] = useState(selectedBranchId || branches[0]?._id || "");
  const [name, setName] = useState("");
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([0, 1, 2, 3, 4, 6]);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");
  const [assignedEmployeeIds, setAssignedEmployeeIds] = useState<string[]>([]);
  const [graceOverride, setGraceOverride] = useState("");
  const [allowOverlapOverride, setAllowOverlapOverride] = useState(false);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    getStaffListAction({ page: 1, limit: 100 }).then((res) => {
      if (res.ok) setStaffList(res.data.data.data);
    });
  }, []);

  const query = useCachedQuery<Paginated<ShiftSchedule>>({
    domain: "shifts:schedules",
    params: { page, branchId: selectedBranchId || "all" },
    tags: ["shift-schedules"],
    staleTimeMs: 60_000,
    fetcher: async () => {
      const res = await listShiftSchedulesAction({
        page,
        limit: 25,
        branchId: selectedBranchId || undefined,
      });
      if (!res.ok) return res;
      return { ok: true, data: res.data.data };
    },
  });

  const rows = query.data?.data ?? [];

  const openCreate = () => {
    setEditing(null);
    setBranchId(selectedBranchId || branches[0]?._id || "");
    setName("");
    setDaysOfWeek([0, 1, 2, 3, 4, 6]);
    setStartTime("09:00");
    setEndTime("17:00");
    setAssignedEmployeeIds([]);
    setGraceOverride("");
    setAllowOverlapOverride(false);
    setNotes("");
    setModalOpen(true);
  };

  const openEdit = (sched: ShiftSchedule) => {
    setEditing(sched);
    setBranchId(
      typeof sched.branchId === "object" ? sched.branchId._id : sched.branchId,
    );
    setName(sched.name);
    setDaysOfWeek(sched.daysOfWeek ?? []);
    setStartTime(sched.startTime);
    setEndTime(sched.endTime);
    setAssignedEmployeeIds(
      (sched.assignedEmployeeIds ?? []).map((e) =>
        typeof e === "object" ? e._id : e,
      ),
    );
    setGraceOverride(
      typeof sched.graceMinutesOverride === "number"
        ? String(sched.graceMinutesOverride)
        : "",
    );
    setAllowOverlapOverride(Boolean(sched.allowOverlapOverride));
    setNotes(sched.notes ?? "");
    setModalOpen(true);
  };

  const toggleDay = (d: number) =>
    setDaysOfWeek((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort(),
    );

  const toggleEmployee = (id: string) =>
    setAssignedEmployeeIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  const isOvernightPreview = endTime <= startTime && startTime !== endTime;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchId) return notify.error(t("schedule.selectBranch"));
    if (daysOfWeek.length === 0) return notify.error(t("schedule.selectDays"));
    if (assignedEmployeeIds.length === 0) {
      return notify.error(t("schedule.selectEmployees"));
    }

    startSave(async () => {
      const payload = {
        branchId,
        name: name.trim(),
        daysOfWeek,
        startTime,
        endTime,
        assignedEmployeeIds,
        graceMinutesOverride: graceOverride.trim()
          ? Number(graceOverride)
          : null,
        allowOverlapOverride,
        notes: notes.trim() || undefined,
      };
      const res = await safeAction(() =>
        editing
          ? updateShiftScheduleAction(editing._id, payload)
          : createShiftScheduleAction(payload),
      );
      if (!res.ok) return notify.apiError(res.error);
      invalidateAfterMutation("shift_schedule_mutated");
      query.refetch({ force: true });
      notify.success(t("common.saved"));
      setModalOpen(false);
    });
  };

  const handleToggleActive = (sched: ShiftSchedule) => {
    startSave(async () => {
      const res = await safeAction(() =>
        updateShiftScheduleAction(sched._id, { isActive: !sched.isActive }),
      );
      if (!res.ok) return notify.apiError(res.error);
      invalidateAfterMutation("shift_schedule_mutated");
      query.refetch({ force: true });
      notify.success(t("common.saved"));
    });
  };

  const columns: Column<ShiftSchedule>[] = [
    {
      key: "name",
      header: t("schedule.name"),
      cell: (s) => (
        <div>
          <p className="font-semibold text-foreground">{s.name}</p>
          <p className="text-xs text-muted-foreground">
            {typeof s.branchId === "object" ? s.branchId.name : "—"}
          </p>
        </div>
      ),
    },
    {
      key: "time",
      header: t("schedule.timeWindow"),
      cell: (s) => (
        <div className="flex items-center gap-1.5 font-mono text-xs font-semibold">
          <span dir="ltr">
            {s.startTime} — {s.endTime}
          </span>
          {s.isOvernight && (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] text-indigo-700 dark:text-indigo-300"
              title={t("schedule.overnight")}
            >
              <FiMoon className="size-3" />
              {t("schedule.overnight")}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "days",
      header: t("schedule.days"),
      cell: (s) => (
        <div className="flex flex-wrap gap-1">
          {(s.daysOfWeek ?? []).map((d) => (
            <span
              key={d}
              className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium"
            >
              {t(WEEKDAY_KEYS[d])}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: "employees",
      header: t("schedule.assignedEmployees"),
      cell: (s) => (
        <div className="flex flex-wrap gap-1 text-xs">
          {(s.assignedEmployeeIds ?? []).map((e, i) => (
            <span
              key={typeof e === "object" ? e._id : `${e}-${i}`}
              className="rounded-full border border-border bg-card px-2 py-0.5"
            >
              {typeof e === "object" ? e.fullName : e}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: "status",
      header: t("common.status"),
      cell: (s) => (
        <StatusBadge value={s.isActive ? "active" : "inactive"} />
      ),
    },
    {
      key: "actions",
      header: t("common.actions"),
      align: "end",
      cell: (s) => (
        <div className="flex justify-end gap-1.5">
          <AppButton size="sm" variant="ghost" onClick={() => openEdit(s)}>
            <FiEdit2 className="size-3.5" />
          </AppButton>
          <AppButton
            size="sm"
            variant="ghost"
            disabled={saving}
            onClick={() => handleToggleActive(s)}
          >
            <FiPower className="size-3.5" />
          </AppButton>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {t("schedule.subtitle")}
        </p>
        <AppButton onClick={openCreate}>
          <FiPlus className="size-4" />
          {t("schedule.addSchedule")}
        </AppButton>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r._id}
        loading={query.isLoading}
        storageKey="shift-schedules"
      />
      <TablePagination meta={query.data?.meta} onPage={setPage} />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t("schedule.editSchedule") : t("schedule.addSchedule")}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("schedule.name")} *
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("schedule.namePlaceholder")}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("common.branch")} *
              </label>
              <select
                required
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="">{t("common.select")}</option>
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("schedule.startTime")} *
              </label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("schedule.endTime")} *
              </label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              />
            </div>
          </div>

          {isOvernightPreview && (
            <p className="flex items-center gap-1.5 rounded-xl bg-indigo-500/10 px-3 py-2 text-xs text-indigo-700 dark:text-indigo-300">
              <FiMoon className="size-3.5" />
              {t("schedule.overnightHint")}
            </p>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-muted-foreground">
              {t("schedule.days")} *
            </label>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAY_KEYS.map((key, idx) => {
                const active = daysOfWeek.includes(idx);
                return (
                  <button
                    type="button"
                    key={key}
                    onClick={() => toggleDay(idx)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "border-main-color bg-main-color text-white"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {t(key)}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-muted-foreground">
              {t("schedule.assignedEmployees")} *
            </label>
            <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-border p-2">
              {staffList.map((emp) => {
                const checked = assignedEmployeeIds.includes(emp._id);
                return (
                  <button
                    type="button"
                    key={emp._id}
                    onClick={() => toggleEmployee(emp._id)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                      checked
                        ? "border-main-color bg-main-color/15 text-main-color"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {emp.fullName}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("schedule.graceMinutesOverride")} ({t("common.optional")})
              </label>
              <input
                type="number"
                min={0}
                max={240}
                value={graceOverride}
                onChange={(e) => setGraceOverride(e.target.value)}
                placeholder="15"
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 self-end rounded-xl border border-border px-3 py-2.5 text-xs font-medium">
              <input
                type="checkbox"
                checked={allowOverlapOverride}
                onChange={(e) => setAllowOverlapOverride(e.target.checked)}
              />
              {t("schedule.allowOverlapOverride")}
            </label>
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
              onClick={() => setModalOpen(false)}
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
