"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { FiClock, FiEye, FiShield } from "react-icons/fi";
import ShiftSchedulesPanel from "./ShiftSchedulesPanel";
import ShiftAttendancePanel from "./ShiftAttendancePanel";
import SegmentedTabs from "@/components/shared/segmented-tabs/SegmentedTabs";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import Money from "@/components/shared/money/Money";
import AppForm from "@/components/shared/app-form/AppForm";
import AppInput from "@/components/shared/app-input/AppInput";
import AppMoneyInput from "@/components/shared/app-money-input/AppMoneyInput";
import AppSelectOptions from "@/components/shared/app-select-options/AppSelectOptions";
import AppTextarea from "@/components/shared/app-textarea/AppTextarea";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import CachedDataNotice from "@/components/cache/CachedDataNotice";
import UnconfirmedTransactionAlert from "@/components/network/UnconfirmedTransactionAlert";
import { useT } from "@/i18n/LocaleProvider";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import { usePreservedState, useScrollRestoration } from "@/hooks/usePreservedState";
import { useTransactionGuard } from "@/hooks/useTransactionGuard";
import { invalidateAfterMutation } from "@/lib/cacheInvalidation";
import { formatDateTime } from "@/lib/format";
import { parseMinor } from "@/lib/money";
import { useAppSelector } from "@/redux/store/hooks";
import $SCHEMAS_REPOSITORY from "@/schemas/schemas.repo";
import {
  addCashMovementAction,
  getCurrentShiftAction,
  getHandoversAction,
  getShiftAction,
  getShiftsAction,
  handoverShiftAction,
  openShiftAction,
} from "@/services/actions/shifts.action";
import { confirmDialog, notify } from "@/services/utils/helpers/alerts";
import { isConnectivityError } from "@/services/utils/httpError";
import { safeAction } from "@/services/utils/safeAction";
import type { Paginated } from "@/services/types/api_interface";
import type {
  ActiveShift,
  ShiftDetailPayload,
  ShiftHandover,
  ShiftRow,
} from "@/services/types/shift_interface";

const COMPONENTS = {
  input: AppInput,
  money: AppMoneyInput,
  select: AppSelectOptions,
  textarea: AppTextarea,
};

export default function ShiftsView({
  initialShift,
  initialBranchId,
  initialHandovers,
  initialShifts,
  isOwner,
}: {
  initialShift: ActiveShift | null;
  initialBranchId: string;
  initialHandovers: Paginated<ShiftHandover> | null;
  initialShifts: Paginated<ShiftRow> | null;
  isOwner: boolean;
}) {
  const { t, locale } = useT();
  const branches = useAppSelector((s) => s.user.branches);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);
  const activeBranchId =
    selectedBranchId || initialBranchId || branches[0]?._id || "";

  useScrollRestoration("shifts");

  const searchParams = useSearchParams();
  const profile = useAppSelector((s) => s.user.profile);
  const canManageSchedules =
    isOwner || Boolean(profile?.permissions?.canManageShiftSchedules);

  const [tab, setTab] = usePreservedState<
    "current" | "handovers" | "history" | "schedules" | "attendance"
  >("shifts:tab", "current");

  useEffect(() => {
    const requested = searchParams?.get("tab");
    if (
      requested === "attendance" ||
      requested === "schedules" ||
      requested === "handovers" ||
      requested === "history" ||
      requested === "current"
    ) {
      setTab(requested);
    }
  }, [searchParams, setTab]);
  const [handoverPage, setHandoverPage] = usePreservedState(
    "shifts:handoverPage",
    1,
  );
  const [shiftPage, setShiftPage] = usePreservedState("shifts:shiftPage", 1);
  const [detail, setDetail] = useState<ShiftDetailPayload | null>(null);
  const [pending, startTransition] = useTransition();
  const handoverTxGuard = useTransactionGuard("shift_handover");

  const openSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Pharmacy.openShiftSchema(t),
    [t],
  );
  const moveSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Pharmacy.cashMovementSchema(t),
    [t],
  );
  const handoverSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Pharmacy.handoverShiftSchema(t),
    [t],
  );

  // Active shift ALWAYS revalidates live (staleTimeMs: 0)
  const shiftMatchesSsr = activeBranchId === initialBranchId;
  const currentShiftQuery = useCachedQuery<ActiveShift | null>({
    domain: "shifts:current",
    params: { branchId: activeBranchId },
    tags: ["shifts"],
    staleTimeMs: 0,
    enabled: Boolean(activeBranchId),
    branchIdOverride: activeBranchId || null,
    initialData: shiftMatchesSsr ? initialShift : undefined,
    initialParamsMatch: shiftMatchesSsr,
    notifyOnError: false,
    fetcher: async () => {
      const res = await getCurrentShiftAction({ branchId: activeBranchId });
      if (!res.ok) return res;
      return { ok: true, data: res.data.data };
    },
  });

  const handoversQuery = useCachedQuery<Paginated<ShiftHandover> | null>({
    domain: "shifts:handovers",
    params: { page: handoverPage, branchId: selectedBranchId || "all" },
    tags: ["shifts"],
    staleTimeMs: 30_000,
    enabled: isOwner && tab === "handovers",
    initialData:
      handoverPage === 1 && !selectedBranchId ? initialHandovers : undefined,
    initialParamsMatch: handoverPage === 1 && !selectedBranchId,
    fetcher: async () => {
      const res = await getHandoversAction({
        page: handoverPage,
        limit: 25,
        branchId: selectedBranchId || undefined,
      });
      if (!res.ok) return res;
      return { ok: true, data: res.data.data };
    },
  });

  const historyQuery = useCachedQuery<Paginated<ShiftRow> | null>({
    domain: "shifts:history",
    params: { page: shiftPage, branchId: selectedBranchId || "all" },
    tags: ["shifts"],
    staleTimeMs: 30_000,
    enabled: isOwner && tab === "history",
    initialData:
      shiftPage === 1 && !selectedBranchId ? initialShifts : undefined,
    initialParamsMatch: shiftPage === 1 && !selectedBranchId,
    fetcher: async () => {
      const res = await getShiftsAction({
        page: shiftPage,
        limit: 25,
        branchId: selectedBranchId || undefined,
      });
      if (!res.ok) return res;
      return { ok: true, data: res.data.data };
    },
  });

  const shift = currentShiftQuery.data ?? null;
  const handovers = handoversQuery.data ?? initialHandovers;
  const shifts = historyQuery.data ?? initialShifts;

  const reloadCurrent = () => {
    void currentShiftQuery.refetch({ force: true });
  };

  const onOpenShift = async (values: { openingCashMajor: string }) => {
    if (!activeBranchId) {
      notify.error(t("val.selectBranch"));
      return;
    }
    const res = await openShiftAction({
      branchId: activeBranchId,
      openingCashMinor: parseMinor(values.openingCashMajor) ?? 0,
    });
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("app.savedSuccess"));
    currentShiftQuery.setLocalData(res.data.data);
    invalidateAfterMutation("shift_changed");
  };

  const onCashMovement = async (values: {
    type: "deposit" | "withdrawal";
    amountMajor: string;
    reason: string;
  }) => {
    if (!shift) return;
    const res = await addCashMovementAction(shift._id, {
      type: values.type,
      amountMinor: parseMinor(values.amountMajor) ?? 0,
      paymentMethod: "cash",
      reason: values.reason.trim(),
    });
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("app.savedSuccess"));
    invalidateAfterMutation("shift_changed");
    reloadCurrent();
  };

  const onHandover = async (values: {
    actualCashMajor: string;
    notes?: string;
  }) => {
    if (!shift || handoverTxGuard.isUnconfirmed) return;
    const ok = await confirmDialog({
      title: t("shift.blindHandover"),
      text: t("shift.confirmHandover"),
      confirmText: t("app.confirm"),
      cancelText: t("app.cancel"),
      danger: false,
    });
    if (!ok) return;

    const idempotencyKey = `ho-${shift._id}`;
    const res = await safeAction(() =>
      handoverShiftAction(shift._id, {
        actualCashMinor: parseMinor(values.actualCashMajor) ?? 0,
        notes: values.notes?.trim() || undefined,
        idempotencyKey,
      }),
    );
    if (!res.ok) {
      if (isConnectivityError(res.error)) {
        handoverTxGuard.markUnconfirmed(idempotencyKey);
        return;
      }
      return notify.apiError(res.error, { isCriticalMutation: true });
    }
    handoverTxGuard.clearUnconfirmed();
    // Strictly blind confirmation toast — never reveals expected cash or discrepancies
    notify.success(t("shift.handoverSubmitted"));
    currentShiftQuery.setLocalData(null);
    invalidateAfterMutation("shift_changed");
  };

  const openShiftDetail = (id: string) => {
    startTransition(async () => {
      const res = await getShiftAction(id);
      if (res.ok) setDetail(res.data.data);
      else notify.apiError(res.error);
    });
  };

  const handoverColumns: Column<ShiftHandover>[] = [
    {
      key: "handedOverAt",
      header: t("app.date"),
      cell: (h) => (
        <span className="text-xs">{formatDateTime(h.handedOverAt, locale)}</span>
      ),
    },
    {
      key: "branch",
      header: t("purchase.branch"),
      cell: (h) =>
        typeof h.branchId === "object" && h.branchId ? h.branchId.name : "—",
    },
    {
      key: "employee",
      header: t("shift.employee"),
      cell: (h) =>
        typeof h.employeeId === "object" && h.employeeId
          ? h.employeeId.fullName
          : "—",
    },
    {
      key: "expected",
      header: t("shift.expectedCash"),
      cell: (h) => <Money minor={h.expectedCashMinor} />,
    },
    {
      key: "actual",
      header: t("shift.actualCash"),
      cell: (h) => <Money minor={h.actualCashMinor} />,
    },
    {
      key: "diff",
      header: t("shift.difference"),
      cell: (h) => <Money minor={h.differenceMinor} tone="auto" signed />,
    },
    {
      key: "status",
      header: t("app.status"),
      cell: (h) => (
        <StatusBadge value={h.discrepancyStatus || "balanced"} />
      ),
    },
  ];

  const shiftColumns: Column<ShiftRow>[] = [
    {
      key: "branch",
      header: t("purchase.branch"),
      cell: (s) => s.branchId?.name || "—",
    },
    {
      key: "employee",
      header: t("shift.employee"),
      cell: (s) => s.employeeId?.fullName || "—",
    },
    {
      key: "openedAt",
      header: t("shift.openedAt"),
      cell: (s) => (
        <span className="text-xs">{formatDateTime(s.openedAt, locale)}</span>
      ),
    },
    {
      key: "closedAt",
      header: t("shift.closedAt"),
      cell: (s) => (
        <span className="text-xs">{formatDateTime(s.closedAt, locale)}</span>
      ),
    },
    {
      key: "sales",
      header: t("dashboard.totalSales"),
      cell: (s) => <Money minor={s.cashSalesTotalMinor} />,
    },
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
        <AppButton
          size="sm"
          variant="ghost"
          onClick={() => openShiftDetail(s._id)}
        >
          <FiEye className="size-3.5" />
        </AppButton>
      ),
    },
  ];

  return (
    <div className="space-y-5 p-4 lg:p-6">
      {(isOwner || canManageSchedules) && (
        <SegmentedTabs
          value={tab}
          onChange={setTab}
          options={[
            { value: "current", label: t("shift.currentTab") },
            ...(isOwner
              ? [
                  { value: "handovers" as const, label: t("shift.handoversTab") },
                  { value: "history" as const, label: t("shift.historyTab") },
                ]
              : []),
            ...(canManageSchedules
              ? [
                  { value: "schedules" as const, label: t("shift.schedulesTab") },
                  {
                    value: "attendance" as const,
                    label: t("shift.attendanceTab"),
                  },
                ]
              : []),
          ]}
        />
      )}

      {tab === "current" &&
        (!shift ? (
          <div className="max-w-lg rounded-2xl border border-border bg-card p-6 shadow-sm">
            <h2 className="mb-4 flex items-center gap-2 text-base font-bold">
              <FiClock className="size-5 text-main-color" />
              {t("shift.openShift")}
            </h2>
            <AppForm
              schema={openSchema}
              defaultValues={{ openingCashMajor: "1000.00" }}
              components={COMPONENTS}
              buttonText={t("shift.openShift")}
              onSubmit={onOpenShift}
              fields={[
                {
                  name: "openingCashMajor",
                  type: "money",
                  label: t("shift.openingCash"),
                },
              ]}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Blind Handover Card */}
            <div className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-bold">
                  <FiShield className="size-5 text-main-color" />
                  {t("shift.blindHandover")}
                </h2>
                <StatusBadge value="open" />
              </div>

              <div className="rounded-xl bg-sky-500/15 px-3.5 py-2.5 text-xs text-sky-800 dark:text-sky-300">
                {t("shift.blindNotice")}
              </div>

              <div className="space-y-1 text-xs text-muted-foreground">
                <div>
                  {t("purchase.branch")}:{" "}
                  <strong className="text-foreground">
                    {shift.branch?.name}
                  </strong>
                </div>
                <div>
                  {t("shift.employee")}:{" "}
                  <strong className="text-foreground">
                    {shift.employee?.fullName}
                  </strong>
                </div>
                <div>
                  {t("shift.openedAt")}:{" "}
                  <strong className="text-foreground">
                    {formatDateTime(shift.openedAt, locale)}
                  </strong>
                </div>
              </div>

              <AppForm
                key={`ho-${shift._id}`}
                schema={handoverSchema}
                defaultValues={{ actualCashMajor: "", notes: "" }}
                components={COMPONENTS}
                buttonText={t("shift.submitHandover")}
                onSubmit={onHandover}
                layoutClassName="space-y-3"
                fields={[
                  {
                    name: "actualCashMajor",
                    type: "money",
                    label: t("shift.actualCash"),
                  },
                  {
                    name: "notes",
                    type: "textarea",
                    label: t("shift.notes"),
                  },
                ]}
              />
              {handoverTxGuard.isUnconfirmed && (
                <UnconfirmedTransactionAlert
                  verifying={handoverTxGuard.verifying}
                  onVerify={() =>
                    void handoverTxGuard.verify({
                      onAlreadyCompleted: () => {
                        currentShiftQuery.setLocalData(null);
                        invalidateAfterMutation("shift_changed");
                      },
                    })
                  }
                  onDismiss={handoverTxGuard.clearUnconfirmed}
                />
              )}
            </div>

            {/* Cash Movement Card */}
            <div className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
              <h2 className="text-base font-bold">{t("shift.cashMovement")}</h2>
              <AppForm
                key={`cm-${shift._id}`}
                schema={moveSchema}
                defaultValues={{ type: "deposit", amountMajor: "", reason: "" }}
                components={COMPONENTS}
                buttonText={t("app.confirm")}
                onSubmit={onCashMovement}
                layoutClassName="space-y-3"
                fields={[
                  {
                    name: "type",
                    type: "select",
                    label: t("shift.movementType"),
                    props: {
                      options: [
                        { value: "deposit", label: t("shift.deposit") },
                        { value: "withdrawal", label: t("shift.withdrawal") },
                      ],
                    },
                  },
                  {
                    name: "amountMajor",
                    type: "money",
                    label: t("shift.amount"),
                  },
                  {
                    name: "reason",
                    type: "input",
                    label: t("app.reason"),
                  },
                ]}
              />
            </div>
          </div>
        ))}

      {tab === "handovers" && isOwner && (
        <div className="space-y-4">
          <CachedDataNotice
            isOfflineData={handoversQuery.isOfflineData}
            isRefreshing={handoversQuery.isRefreshing}
            onRefresh={() => void handoversQuery.refetch({ force: true })}
          />
          <DataTable
            columns={handoverColumns}
            rows={handovers?.data ?? []}
            rowKey={(r) => r._id}
            loading={pending || handoversQuery.isLoading}
            storageKey="shifts-handovers"
          />
          {handovers && (
            <TablePagination meta={handovers.meta} onPage={setHandoverPage} />
          )}
        </div>
      )}

      {tab === "history" && isOwner && (
        <div className="space-y-4">
          <CachedDataNotice
            isOfflineData={historyQuery.isOfflineData}
            isRefreshing={historyQuery.isRefreshing}
            onRefresh={() => void historyQuery.refetch({ force: true })}
          />
          <DataTable
            columns={shiftColumns}
            rows={shifts?.data ?? []}
            rowKey={(r) => r._id}
            loading={pending || historyQuery.isLoading}
            storageKey="shifts-history"
          />
          {shifts && (
            <TablePagination meta={shifts.meta} onPage={setShiftPage} />
          )}
        </div>
      )}

      {tab === "schedules" && canManageSchedules && <ShiftSchedulesPanel />}

      {tab === "attendance" && canManageSchedules && (
        <ShiftAttendancePanel isOwner={isOwner} />
      )}

      {/* Owner Shift Detail Modal */}
      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={t("shift.details")}
        size="lg"
      >
        {detail && (
          <div className="space-y-4 text-sm">
            {detail.handover && (
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-muted/30 p-3 text-xs sm:grid-cols-3">
                <div>
                  <div className="text-muted-foreground">
                    {t("shift.expectedCash")}
                  </div>
                  <Money minor={detail.handover.expectedCashMinor} />
                </div>
                <div>
                  <div className="text-muted-foreground">
                    {t("shift.actualCash")}
                  </div>
                  <Money minor={detail.handover.actualCashMinor} />
                </div>
                <div>
                  <div className="text-muted-foreground">
                    {t("shift.difference")}
                  </div>
                  <Money
                    minor={detail.handover.differenceMinor}
                    tone="auto"
                    signed
                  />
                </div>
              </div>
            )}

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase text-muted-foreground">
                {t("shift.cashTransactions")} ({detail.cashTransactions.length})
              </h4>
              <div className="max-h-64 space-y-1.5 overflow-y-auto">
                {detail.cashTransactions.map((tx) => (
                  <div
                    key={tx._id}
                    className="flex items-center justify-between rounded-xl border border-border px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold">{tx.type}</span>
                      {tx.reason ? ` · ${tx.reason}` : ""}
                      <div className="text-[11px] text-muted-foreground">
                        {formatDateTime(tx.createdAt, locale)}
                      </div>
                    </div>
                    <Money
                      minor={tx.direction === "out" ? -tx.amountMinor : tx.amountMinor}
                      tone="auto"
                      signed
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
