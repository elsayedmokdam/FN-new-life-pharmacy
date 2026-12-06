"use client";

import { useMemo, useState, useTransition } from "react";
import { FiAlertOctagon, FiMinusCircle, FiSliders } from "react-icons/fi";
import SegmentedTabs from "@/components/shared/segmented-tabs/SegmentedTabs";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import SearchInput from "@/components/shared/search-input/SearchInput";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import MedicineRankBadge from "@/components/shared/medicine-rank-badge/MedicineRankBadge";
import Money from "@/components/shared/money/Money";
import Modal from "@/components/shared/modal/Modal";
import AppForm from "@/components/shared/app-form/AppForm";
import AppInput from "@/components/shared/app-input/AppInput";
import AppSelectOptions from "@/components/shared/app-select-options/AppSelectOptions";
import AppButton from "@/components/shared/app-button/AppButton";
import MedicinePicker from "@/components/shared/medicine-picker/MedicinePicker";
import BarcodeScanButton from "@/components/shared/barcode-scanner/BarcodeScanButton";
import CameraScannerDialog from "@/components/shared/barcode-scanner/CameraScannerDialog";
import IsEmpty from "@/components/shared/is-empty/IsEmpty";
import { useT } from "@/i18n/LocaleProvider";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import {
  usePreservedState,
  useScrollRestoration,
} from "@/hooks/usePreservedState";
import { invalidateAfterMutation } from "@/lib/cacheInvalidation";
import { formatDate, formatDateTime } from "@/lib/format";
import { decomposeStockUnits } from "@/lib/packaging";
import { useAppSelector } from "@/redux/store/hooks";
import $SCHEMAS_REPOSITORY from "@/schemas/schemas.repo";
import {
  createAdjustmentAction,
  getBatchesAction,
  getDeadStockAlertsAction,
  getExpiryAlertsAction,
  getInventoryAction,
  getMovementsAction,
  resetInventoryAction,
  updateStockThresholdAction,
} from "@/services/actions/inventory.action";
import { confirmDialog, notify } from "@/services/utils/helpers/alerts";
import type { Paginated } from "@/services/types/api_interface";
import type {
  BatchRow,
  DeadStockPage,
  DeadStockRow,
  ExpiryAlertsPayload,
  StockMovementRow,
  StockRow,
} from "@/services/types/inventory_interface";
import type { StockAdjustmentType } from "@/services/types/enums";
import PredictiveAlertsPanel from "./PredictiveAlertsPanel";
import RemoveStockModal, {
  type RemoveStockInitialContext,
} from "./RemoveStockModal";

const COMPONENTS = { input: AppInput, select: AppSelectOptions };

export default function InventoryView({
  initialStock,
  isOwner,
  canAdjust,
}: {
  initialStock: Paginated<StockRow>;
  isOwner: boolean;
  canAdjust: boolean;
}) {
  const { t, locale } = useT();
  const profile = useAppSelector((s) => s.user.profile);
  const branches = useAppSelector((s) => s.user.branches);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);
  const canViewAlerts =
    isOwner || Boolean(profile?.permissions?.canViewStockAlerts);

  useScrollRestoration("inventory");

  const [tab, setTab] = usePreservedState<
    | "stock"
    | "batches"
    | "movements"
    | "low"
    | "expiry"
    | "dead"
    | "adjust"
    | "reset"
  >("inventory:tab", "stock");
  const [mutationPending, startTransition] = useTransition();

  const [stockPage, setStockPage] = usePreservedState<number>(
    "inventory:stockPage",
    1,
  );
  const [search, setSearch] = usePreservedState<string>("inventory:search", "");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [removeStockOpen, setRemoveStockOpen] = useState(false);
  const [removeStockInitial, setRemoveStockInitial] =
    useState<RemoveStockInitialContext | null>(null);

  const openRemoveStock = (ctx?: RemoveStockInitialContext | null) => {
    setRemoveStockInitial(ctx ?? null);
    setRemoveStockOpen(true);
  };

  const [batchPage, setBatchPage] = usePreservedState<number>(
    "inventory:batchPage",
    1,
  );
  const [movPage, setMovPage] = usePreservedState<number>(
    "inventory:movPage",
    1,
  );
  const [deadDays, setDeadDays] = usePreservedState<number>(
    "inventory:deadDays",
    60,
  );

  const stockQuery = useCachedQuery<Paginated<StockRow>>({
    domain: "inventory:stock",
    params: {
      page: stockPage,
      limit: 25,
      search: search || undefined,
      branchId: selectedBranchId || undefined,
    },
    tags: ["inventory"],
    staleTimeMs: 30_000,
    gcTimeMs: 180_000,
    initialData: initialStock,
    initialParamsMatch: stockPage === 1 && !search,
    enabled: tab === "stock",
    fetcher: async () => {
      const res = await getInventoryAction({
        page: stockPage,
        limit: 25,
        search: search || undefined,
        branchId: selectedBranchId || undefined,
      });
      return res.ok ? { ok: true, data: res.data.data } : res;
    },
  });

  const batchesQuery = useCachedQuery<Paginated<BatchRow>>({
    domain: "inventory:batches",
    params: {
      page: batchPage,
      limit: 25,
      branchId: selectedBranchId || undefined,
    },
    tags: ["batches", "inventory"],
    staleTimeMs: 30_000,
    gcTimeMs: 180_000,
    enabled: tab === "batches",
    fetcher: async () => {
      const res = await getBatchesAction({
        page: batchPage,
        limit: 25,
        branchId: selectedBranchId || undefined,
      });
      return res.ok ? { ok: true, data: res.data.data } : res;
    },
  });

  const movementsQuery = useCachedQuery<Paginated<StockMovementRow>>({
    domain: "inventory:movements",
    params: {
      page: movPage,
      limit: 25,
      branchId: selectedBranchId || undefined,
    },
    tags: ["inventory"],
    staleTimeMs: 30_000,
    gcTimeMs: 180_000,
    enabled: tab === "movements" && isOwner,
    fetcher: async () => {
      const res = await getMovementsAction({
        page: movPage,
        limit: 25,
        branchId: selectedBranchId || undefined,
      });
      return res.ok ? { ok: true, data: res.data.data } : res;
    },
  });

  const expiryQuery = useCachedQuery<ExpiryAlertsPayload>({
    domain: "inventory:expiry",
    params: { days: 90, branchId: selectedBranchId || undefined },
    tags: ["batches", "inventory"],
    staleTimeMs: 60_000,
    gcTimeMs: 300_000,
    enabled: tab === "expiry" && isOwner,
    fetcher: async () => {
      const res = await getExpiryAlertsAction({
        days: 90,
        branchId: selectedBranchId || undefined,
      });
      return res.ok ? { ok: true, data: res.data.data } : res;
    },
  });

  const deadQuery = useCachedQuery<DeadStockPage>({
    domain: "inventory:dead",
    params: { days: deadDays, limit: 100, branchId: selectedBranchId || undefined },
    tags: ["inventory"],
    staleTimeMs: 60_000,
    gcTimeMs: 300_000,
    enabled: tab === "dead" && isOwner,
    fetcher: async () => {
      const res = await getDeadStockAlertsAction({
        days: deadDays,
        limit: 100,
        branchId: selectedBranchId || undefined,
      });
      return res.ok ? { ok: true, data: res.data.data } : res;
    },
  });

  const stock = stockQuery.data ?? initialStock;
  const batches = batchesQuery.data ?? null;
  const movements = movementsQuery.data ?? null;
  const expiry = expiryQuery.data ?? null;
  const dead = deadQuery.data ?? null;
  const pending =
    mutationPending ||
    stockQuery.isLoading ||
    stockQuery.isRefreshing ||
    batchesQuery.isLoading ||
    movementsQuery.isLoading ||
    expiryQuery.isLoading ||
    deadQuery.isLoading;

  // Adjustment state
  const [adjBranchId, setAdjBranchId] = useState(
    selectedBranchId || branches[0]?._id || "",
  );
  const [adjMedId, setAdjMedId] = useState("");
  const [adjMedLabel, setAdjMedLabel] = useState("");
  const [adjType, setAdjType] = useState<StockAdjustmentType>("damaged");
  const [adjDelta, setAdjDelta] = useState("-1");
  const [adjReason, setAdjReason] = useState("");

  // Edit threshold modal state
  const [thresholdTarget, setThresholdTarget] = useState<StockRow | null>(null);
  const [editMinThreshold, setEditMinThreshold] = useState("10");
  const [editReorderQty, setEditReorderQty] = useState("0");
  const [savingThreshold, setSavingThreshold] = useState(false);

  const openThresholdModal = (row: StockRow) => {
    setEditMinThreshold(String(row.minStockThreshold ?? 10));
    setEditReorderQty(String(row.suggestedReorderQty ?? 0));
    setThresholdTarget(row);
  };

  const onSaveThreshold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!thresholdTarget) return;
    setSavingThreshold(true);
    try {
      const res = await updateStockThresholdAction(thresholdTarget._id, {
        minStockThreshold: Math.max(0, Number(editMinThreshold) || 0),
        suggestedReorderQty: Math.max(0, Number(editReorderQty) || 0),
      });
      if (!res.ok) return notify.apiError(res.error);
      notify.success(t("app.savedSuccess"));
      setThresholdTarget(null);
      stockQuery.setLocalData({
        ...stock,
        data: stock.data.map((r) =>
          r._id === thresholdTarget._id ? { ...r, ...res.data.data } : r,
        ),
      });
      invalidateAfterMutation("inventory_mutated");
    } finally {
      setSavingThreshold(false);
    }
  };

  const resetSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Pharmacy.resetInventorySchema(t),
    [t],
  );

  const onSubmitAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    const deltaNum = Number(adjDelta);
    if (!adjBranchId || !adjMedId || !Number.isInteger(deltaNum) || deltaNum === 0) {
      notify.error(t("val.nonZero"));
      return;
    }
    startTransition(async () => {
      const res = await createAdjustmentAction({
        branchId: adjBranchId,
        medicineId: adjMedId,
        adjustmentType: adjType,
        quantityDelta: deltaNum,
        reason: adjReason.trim(),
      });
      if (!res.ok) return notify.apiError(res.error);
      invalidateAfterMutation("inventory_mutated");
      notify.success(t("app.savedSuccess"));
      setAdjDelta("-1");
      setAdjReason("");
    });
  };

  const onSubmitReset = async (values: {
    scope: "branch" | "all_branches";
    branchId?: string;
    reason: string;
    confirmText: "RESET INVENTORY";
    password: string;
  }) => {
    const ok = await confirmDialog({
      title: t("inventory.resetDangerTitle"),
      text: t("inventory.resetDangerDesc"),
      confirmText: t("app.confirm"),
      cancelText: t("app.cancel"),
      danger: true,
    });
    if (!ok) return;
    const res = await resetInventoryAction({
      scope: values.scope,
      ...(values.scope === "branch" ? { branchId: values.branchId } : {}),
      confirmText: "RESET INVENTORY",
      password: values.password,
      reason: values.reason.trim(),
    });
    if (!res.ok) return notify.apiError(res.error);
    invalidateAfterMutation("inventory_mutated");
    notify.success(
      t("inventory.resetSuccess", { units: res.data.data.totalUnitsReset }),
    );
  };

  const stockColumns: Column<StockRow>[] = [
    {
      key: "medicine",
      header: t("pos.medicine"),
      cell: (r) => (
        <span className="font-semibold">{r.medicine?.brandName || "—"}</span>
      ),
    },
    {
      key: "branch",
      header: t("purchase.branch"),
      cell: (r) => r.branch?.name || "—",
    },
    {
      key: "qty",
      header: t("inventory.availableQty"),
      cell: (r) => {
        const isStrip = Boolean(r.isStripBased ?? r.medicine?.isStripBased);
        const spp = r.stripsPerPack ?? r.medicine?.stripsPerPack ?? 1;
        if (!isStrip || spp <= 1) {
          return <span className="num font-bold">{r.availableQuantity}</span>;
        }
        const bd = decomposeStockUnits(r.availableQuantity, spp, true);
        return (
          <div className="num">
            <div className="font-bold">
              {t("packaging.stockShort", {
                packs: bd.completePacks,
                strips: bd.looseStrips,
              })}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {bd.totalBaseUnits} {t("packaging.stripsTotal")}
            </div>
          </div>
        );
      },
    },
    ...(isOwner
      ? [
          {
            key: "wac",
            header: t("inventory.avgCost"),
            cell: (r: StockRow) => <Money minor={r.weightedAvgCostMinor} />,
          },
        ]
      : []),
    {
      key: "price",
      header: t("inventory.sellingPrice"),
      cell: (r) => {
        const isStrip = Boolean(r.isStripBased ?? r.medicine?.isStripBased);
        return (
          <div>
            <Money minor={r.sellingPriceMinor} />
            {isStrip && r.stripSellingPriceMinor ? (
              <div className="text-[10px] text-muted-foreground">
                <Money minor={r.stripSellingPriceMinor} /> /{" "}
                {t("packaging.stripUnit")}
              </div>
            ) : null}
          </div>
        );
      },
    },
    ...(isOwner
      ? [
          {
            key: "val",
            header: t("inventory.stockValue"),
            cell: (r: StockRow) => <Money minor={r.inventoryValueMinor} />,
          },
          {
            key: "rank",
            header: t("rank.label"),
            cell: (r: StockRow) =>
              r.activeDiscountRank ? (
                <MedicineRankBadge
                  rank={r.activeDiscountRank}
                  discountPctBps={r.activeWeightedDiscountPctBps}
                  showPercent
                  compact
                />
              ) : (
                <span className="text-xs text-muted-foreground">—</span>
              ),
          },
        ]
      : []),
    {
      key: "expiry",
      header: t("inventory.nearestExpiry"),
      cell: (r) => (
        <span className="text-xs">{formatDate(r.nearestExpiryDate, locale)}</span>
      ),
    },
    {
      key: "status",
      header: t("app.status"),
      cell: (r) => <StatusBadge value={r.stockStatus} />,
    },
    ...(isOwner || canAdjust
      ? [
          {
            key: "actions",
            header: t("app.actions"),
            align: "end" as const,
            cell: (r: StockRow) => (
              <div className="flex items-center justify-end gap-1">
                {r.availableQuantity > 0 && (
                  <AppButton
                    size="sm"
                    variant="ghost"
                    title={t("inventory.removeStockAction")}
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() =>
                      openRemoveStock({
                        branchId: r.branchId,
                        medicineId: r.medicineId,
                        medicineName: r.medicine?.brandName,
                        isStripBased: Boolean(
                          r.isStripBased ?? r.medicine?.isStripBased,
                        ),
                        stripsPerPack:
                          r.stripsPerPack ?? r.medicine?.stripsPerPack ?? 1,
                        availableQuantity: r.availableQuantity,
                      })
                    }
                  >
                    <FiMinusCircle className="size-3.5" />
                  </AppButton>
                )}
                <AppButton
                  size="sm"
                  variant="ghost"
                  title={t("inventory.editThreshold")}
                  onClick={() => openThresholdModal(r)}
                >
                  <FiSliders className="size-3.5" />
                </AppButton>
              </div>
            ),
          },
        ]
      : []),
  ];

  const batchColumns: Column<BatchRow>[] = [
    {
      key: "medicine",
      header: t("pos.medicine"),
      cell: (b) => (
        <span className="font-semibold">{b.medicine?.brandName || "—"}</span>
      ),
    },
    {
      key: "branch",
      header: t("purchase.branch"),
      cell: (b) => b.branch?.name || "—",
    },
    {
      key: "batchNumber",
      header: t("purchase.batchNumber"),
      cell: (b) => <span className="font-mono text-xs">{b.batchNumber}</span>,
    },
    {
      key: "expiryDate",
      header: t("purchase.expiryDate"),
      cell: (b) => (
        <span className="text-xs font-semibold">
          {formatDate(b.expiryDate, locale)}
        </span>
      ),
    },
    {
      key: "qty",
      header: t("inventory.availableQty"),
      cell: (b) => (
        <span className="num font-bold">
          {b.remainingQuantity} / {b.originalQuantity + (b.bonusQuantity || 0)}
        </span>
      ),
    },
    ...(isOwner
      ? [
          {
            key: "cost",
            header: t("inventory.avgCost"),
            cell: (b: BatchRow) => <Money minor={b.effectiveUnitCostMinor} />,
          },
          {
            key: "rank",
            header: t("rank.label"),
            cell: (b: BatchRow) =>
              b.purchaseDiscountRank ? (
                <MedicineRankBadge
                  rank={b.purchaseDiscountRank}
                  discountPctBps={b.purchaseDiscountPctBps}
                  showPercent
                  compact
                />
              ) : (
                <span className="text-xs text-muted-foreground">—</span>
              ),
          },
        ]
      : []),
    {
      key: "status",
      header: t("app.status"),
      cell: (b) => <StatusBadge value={b.status} />,
    },
    ...(isOwner || canAdjust
      ? [
          {
            key: "actions",
            header: t("app.actions"),
            align: "end" as const,
            cell: (b: BatchRow) =>
              b.remainingQuantity > 0 ? (
                <AppButton
                  size="sm"
                  variant="ghost"
                  title={t("inventory.removeStockAction")}
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() =>
                    openRemoveStock({
                      branchId: b.branch?._id ?? b.branchId,
                      medicineId: b.medicine?._id ?? b.medicineId,
                      medicineName: b.medicine?.brandName,
                      isStripBased: Boolean(b.isStripBased),
                      stripsPerPack: b.stripsPerPack ?? 1,
                      availableQuantity: b.remainingQuantity,
                      batchId: b._id,
                      defaultReason:
                        b.status === "expired" ? "expired" : "damaged",
                    })
                  }
                >
                  <FiMinusCircle className="size-3.5" />
                </AppButton>
              ) : null,
          },
        ]
      : []),
  ];

  const movementColumns: Column<StockMovementRow>[] = [
    {
      key: "date",
      header: t("app.date"),
      cell: (m) => (
        <span className="text-xs">{formatDateTime(m.createdAt, locale)}</span>
      ),
    },
    {
      key: "medicine",
      header: t("pos.medicine"),
      cell: (m) => (
        <span className="font-semibold">{m.medicineId?.brandName || "—"}</span>
      ),
    },
    {
      key: "branch",
      header: t("purchase.branch"),
      cell: (m) => m.branchId?.name || "—",
    },
    {
      key: "type",
      header: t("inventory.movementType"),
      cell: (m) => <StatusBadge value="info" label={m.type} />,
    },
    {
      key: "delta",
      header: t("pos.qty"),
      cell: (m) => (
        <span
          className={`num font-bold ${m.quantityDelta >= 0 ? "text-deposit" : "text-withdrawal"}`}
        >
          {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
        </span>
      ),
    },
    {
      key: "bal",
      header: `${t("inventory.balanceBefore")} → ${t("inventory.balanceAfter")}`,
      cell: (m) => (
        <span className="num text-xs">
          {m.balanceBefore} → {m.balanceAfter}
        </span>
      ),
    },
  ];

  const deadColumns: Column<DeadStockRow>[] = [
    {
      key: "medicine",
      header: t("pos.medicine"),
      cell: (r) => (
        <span className="font-semibold">{r.medicine?.brandName || "—"}</span>
      ),
    },
    {
      key: "branch",
      header: t("purchase.branch"),
      cell: (r) => r.branch?.name || "—",
    },
    {
      key: "qty",
      header: t("inventory.availableQty"),
      cell: (r) => <span className="num">{r.availableQuantity}</span>,
    },
    {
      key: "days",
      header: t("inventory.daysWithoutSales"),
      cell: (r) => <span className="num">{r.daysWithoutSales}d</span>,
    },
    {
      key: "frozen",
      header: t("inventory.frozenCapital"),
      cell: (r) => <Money minor={r.frozenCapitalMinor} tone="debt" />,
    },
  ];

  const tabs: Array<{ value: typeof tab; label: string }> = [
    { value: "stock", label: t("inventory.stockTab") },
    { value: "batches", label: t("inventory.batchesTab") },
    ...(canViewAlerts
      ? [{ value: "low" as const, label: t("inventory.lowStockTab") }]
      : []),
    ...(isOwner
      ? [
          { value: "movements" as const, label: t("inventory.movementsTab") },
          { value: "expiry" as const, label: t("inventory.expiryTab") },
          { value: "dead" as const, label: t("inventory.deadStockTab") },
        ]
      : []),
    ...(canAdjust
      ? [{ value: "adjust" as const, label: t("inventory.adjustmentsTab") }]
      : []),
    ...(isOwner
      ? [{ value: "reset" as const, label: t("inventory.resetTab") }]
      : []),
  ];

  return (
    <div className="space-y-3.5 p-3 lg:p-4">
      <SegmentedTabs value={tab} onChange={setTab} options={tabs} />

      {tab === "stock" && (
        <div className="space-y-4">
          <DataTable
            columns={stockColumns}
            rows={stock.data}
            rowKey={(r) => r._id}
            loading={pending}
            storageKey="inventory-stock"
            toolbar={
              <div className="flex flex-wrap items-center gap-2">
                <SearchInput
                  value={search}
                  onChange={(v) => {
                    setStockPage(1);
                    setSearch(v);
                  }}
                  placeholder={t("pos.scanPlaceholder")}
                />
                <BarcodeScanButton
                  icon="camera"
                  size="sm"
                  onClick={() => setCameraOpen(true)}
                />
                {(isOwner || canAdjust) && (
                  <AppButton
                    size="sm"
                    variant="destructive"
                    onClick={() => openRemoveStock()}
                  >
                    <FiMinusCircle className="size-4" />
                    {t("inventory.removeStockAction")}
                  </AppButton>
                )}
              </div>
            }
          />
          <TablePagination meta={stock.meta} onPage={setStockPage} />
        </div>
      )}

      {tab === "batches" && (
        <div className="space-y-4">
          <DataTable
            columns={batchColumns}
            rows={batches?.data ?? []}
            rowKey={(r) => r._id}
            loading={pending || !batches}
            storageKey="inventory-batches"
          />
          {batches && (
            <TablePagination meta={batches.meta} onPage={setBatchPage} />
          )}
        </div>
      )}

      {tab === "movements" && isOwner && (
        <div className="space-y-4">
          <DataTable
            columns={movementColumns}
            rows={movements?.data ?? []}
            rowKey={(r) => r._id}
            loading={pending || !movements}
            storageKey="inventory-movements"
          />
          {movements && (
            <TablePagination meta={movements.meta} onPage={setMovPage} />
          )}
        </div>
      )}

      {tab === "low" && canViewAlerts && (
        <PredictiveAlertsPanel isOwner={isOwner} />
      )}

      {tab === "expiry" && isOwner && (
        <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-red-500/15 p-3 text-red-700 dark:text-red-300">
              <div className="text-xs">{t("inventory.expiredBucket")}</div>
              <div className="num text-2xl font-bold">
                {expiry?.counts.expired ?? 0}
              </div>
            </div>
            <div className="rounded-xl bg-amber-500/15 p-3 text-amber-800 dark:text-amber-300">
              <div className="text-xs">{t("inventory.within30")}</div>
              <div className="num text-2xl font-bold">
                {expiry?.counts.within30Days ?? 0}
              </div>
            </div>
            <div className="rounded-xl bg-sky-500/15 p-3 text-sky-700 dark:text-sky-300">
              <div className="text-xs">{t("inventory.within60")}</div>
              <div className="num text-2xl font-bold">
                {expiry?.counts.within60Days ?? 0}
              </div>
            </div>
            <div className="rounded-xl bg-muted p-3">
              <div className="text-xs text-muted-foreground">
                {t("inventory.within90")}
              </div>
              <div className="num text-2xl font-bold">
                {expiry?.counts.within90Days ?? 0}
              </div>
            </div>
          </div>

          {(
            [
              ["expired", t("inventory.expiredBucket")],
              ["within30Days", t("inventory.within30")],
              ["within60Days", t("inventory.within60")],
              ["within90Days", t("inventory.within90")],
            ] as const
          ).map(([key, label]) => {
            const list = expiry?.buckets?.[key] ?? [];
            if (!list.length) return null;
            return (
              <div key={key} className="space-y-2">
                <h4 className="text-xs font-bold uppercase text-muted-foreground">
                  {label} ({list.length})
                </h4>
                {list.map((b) => (
                  <div
                    key={b._id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3 text-xs"
                  >
                    <div>
                      <span className="font-bold">{b.medicine?.brandName}</span>{" "}
                      · {b.branch?.name} ·{" "}
                      <span className="font-mono">{b.batchNumber}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="num">
                        {t("pos.qty")}: {b.remainingQuantity}
                      </span>
                      <StatusBadge
                        value={key === "expired" ? "expired" : "warning"}
                        label={formatDate(b.expiryDate, locale)}
                      />
                      {(isOwner || canAdjust) && b.remainingQuantity > 0 && (
                        <AppButton
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            openRemoveStock({
                              branchId: b.branch?._id ?? b.branchId,
                              medicineId: b.medicine?._id ?? b.medicineId,
                              medicineName: b.medicine?.brandName,
                              isStripBased: Boolean(b.isStripBased),
                              stripsPerPack: b.stripsPerPack ?? 1,
                              availableQuantity: b.remainingQuantity,
                              batchId: b._id,
                              defaultReason: "expired",
                            })
                          }
                        >
                          <FiMinusCircle className="size-3.5" />
                          {t("inventory.removeStockAction")}
                        </AppButton>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
          {expiry &&
            !expiry.buckets.expired.length &&
            !expiry.buckets.within30Days.length &&
            !expiry.buckets.within60Days.length &&
            !expiry.buckets.within90Days.length && (
              <IsEmpty message={t("app.noData")} />
            )}
        </div>
      )}

      {tab === "dead" && isOwner && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
            <div className="flex items-center gap-2">
              {[30, 60, 90].map((d) => (
                <AppButton
                  key={d}
                  size="sm"
                  variant={deadDays === d ? "default" : "outline"}
                  onClick={() => setDeadDays(d)}
                >
                  {t("inventory.daysLabel", { days: d })}
                </AppButton>
              ))}
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">
                {t("inventory.frozenCapital")}:
              </span>
              <Money
                minor={dead?.totalFrozenCapitalMinor ?? 0}
                tone="debt"
                className="text-base"
              />
            </div>
          </div>

          <DataTable
            columns={deadColumns}
            rows={dead?.data ?? []}
            rowKey={(r) => r._id}
            loading={pending || !dead}
          />
        </div>
      )}

      {tab === "adjust" && canAdjust && (
        <div className="max-w-xl rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h3 className="mb-4 text-base font-bold">
            {t("inventory.adjustmentsTab")}
          </h3>
          <form onSubmit={onSubmitAdjustment} className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("purchase.branch")}
              </label>
              <select
                required
                value={adjBranchId}
                onChange={(e) => setAdjBranchId(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="">{t("purchase.branch")}</option>
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("pos.medicine")}
              </label>
              <MedicinePicker
                value={adjMedId}
                selectedLabel={adjMedLabel}
                branchId={adjBranchId}
                onSelect={(m) => {
                  setAdjMedId(m?._id ?? "");
                  setAdjMedLabel(m?.brandName ?? "");
                }}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  {t("inventory.adjustmentType")}
                </label>
                <select
                  value={adjType}
                  onChange={(e) =>
                    setAdjType(e.target.value as StockAdjustmentType)
                  }
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                >
                  <option value="damaged">{t("inventory.adjDamaged")}</option>
                  <option value="expired">{t("inventory.adjExpired")}</option>
                  <option value="missing">{t("inventory.adjMissing")}</option>
                  <option value="negative">{t("inventory.adjNegative")}</option>
                  <option value="positive">{t("inventory.adjPositive")}</option>
                  <option value="physical_correction">
                    {t("inventory.adjPhysical")}
                  </option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  {t("inventory.quantityDelta")}
                </label>
                <input
                  type="number"
                  required
                  dir="ltr"
                  value={adjDelta}
                  onChange={(e) => setAdjDelta(e.target.value)}
                  className="num h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("app.reason")} *
              </label>
              <input
                required
                minLength={3}
                value={adjReason}
                onChange={(e) => setAdjReason(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              />
            </div>

            <AppButton type="submit" loading={pending}>
              {t("app.confirm")}
            </AppButton>
          </form>
        </div>
      )}

      {tab === "reset" && isOwner && (
        <div className="max-w-xl rounded-2xl border-2 border-destructive/40 bg-card p-6 shadow-sm">
          <div className="mb-4 flex items-start gap-3 text-destructive">
            <FiAlertOctagon className="size-6 shrink-0" />
            <div>
              <h3 className="text-base font-bold">
                {t("inventory.resetDangerTitle")}
              </h3>
              <p className="mt-1 text-xs">{t("inventory.resetDangerDesc")}</p>
            </div>
          </div>

          <AppForm
            schema={resetSchema}
            defaultValues={{
              scope: "branch",
              branchId: selectedBranchId || branches[0]?._id || "",
              reason: "",
              confirmText: "",
              password: "",
            }}
            components={COMPONENTS}
            buttonText={t("inventory.resetTab")}
            buttonClassName="bg-destructive text-white font-semibold px-6 py-6 rounded-xl w-full flex items-center justify-center gap-2 transition"
            onSubmit={onSubmitReset}
            layoutClassName="space-y-3"
            fields={[
              {
                name: "scope",
                type: "select",
                label: t("inventory.resetScope"),
                props: {
                  options: [
                    { value: "branch", label: t("inventory.resetBranch") },
                    { value: "all_branches", label: t("inventory.resetAll") },
                  ],
                },
              },
              {
                name: "branchId",
                type: "select",
                label: t("purchase.branch"),
                showWhen: (v: any) => v.scope === "branch",
                props: {
                  options: branches.map((b) => ({
                    value: b._id,
                    label: b.name,
                  })),
                },
              },
              { name: "reason", type: "input", label: t("app.reason") },
              {
                name: "confirmText",
                type: "input",
                label: t("inventory.typeConfirm"),
                placeholder: "RESET INVENTORY",
                props: { dir: "ltr" },
              },
              {
                name: "password",
                type: "input",
                label: t("inventory.ownerPassword"),
                props: { type: "password", dir: "ltr" },
              },
            ]}
          />
        </div>
      )}
      <CameraScannerDialog
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onDetect={(code) => {
          setStockPage(1);
          setSearch(code);
        }}
      />

      <RemoveStockModal
        open={removeStockOpen}
        onClose={() => setRemoveStockOpen(false)}
        initial={removeStockInitial}
        onSuccess={() => {
          invalidateAfterMutation("inventory_mutated");
        }}
      />

      <Modal
        open={!!thresholdTarget}
        onClose={() => setThresholdTarget(null)}
        title={`${t("inventory.editThreshold")} — ${thresholdTarget?.medicine?.brandName ?? ""}`}
        size="sm"
      >
        {thresholdTarget && (
          <form onSubmit={onSaveThreshold} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-muted-foreground">
                {t("medicine.minThreshold")}
              </label>
              <input
                type="number"
                min={0}
                required
                value={editMinThreshold}
                onChange={(e) => setEditMinThreshold(e.target.value)}
                className="num h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-muted-foreground">
                {t("inventory.suggestedReorder")}
              </label>
              <input
                type="number"
                min={0}
                required
                value={editReorderQty}
                onChange={(e) => setEditReorderQty(e.target.value)}
                className="num h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <AppButton
                type="button"
                variant="outline"
                onClick={() => setThresholdTarget(null)}
              >
                {t("app.cancel")}
              </AppButton>
              <AppButton type="submit" loading={savingThreshold}>
                {t("app.save")}
              </AppButton>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
