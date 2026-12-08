"use client";

import React, { useEffect, useMemo, useState } from "react";
import { FiAlertTriangle, FiCheckCircle, FiMinusCircle, FiPackage } from "react-icons/fi";
import { useT } from "@/i18n/LocaleProvider";
import { useAppSelector } from "@/redux/store/hooks";
import Modal from "@/components/shared/modal/Modal";
import AppButton from "@/components/shared/app-button/AppButton";
import MedicinePicker from "@/components/shared/medicine-picker/MedicinePicker";
import {
  getBatchesAction,
  getInventoryAction,
  removeStockAction,
} from "@/services/actions/inventory.action";
import type {
  BatchRow,
  RemoveStockResponse,
  StockRemovalReasonCategory,
  StockRow,
  StockUnitType,
} from "@/services/types/inventory_interface";
import type { LookupMedicine } from "@/services/types/medicine_interface";
import { formatDate } from "@/lib/format";
import { notify } from "@/services/utils/helpers/alerts";

export interface RemoveStockInitialContext {
  branchId?: string;
  medicineId?: string;
  medicineName?: string;
  isStripBased?: boolean;
  stripsPerPack?: number;
  availableQuantity?: number;
  batchId?: string;
  defaultReason?: StockRemovalReasonCategory;
}

interface RemoveStockModalProps {
  open: boolean;
  onClose: () => void;
  initial?: RemoveStockInitialContext | null;
  onSuccess?: (result: RemoveStockResponse) => void;
}

const REASONS: Array<{
  value: StockRemovalReasonCategory;
  labelKey: string;
}> = [
  { value: "damaged", labelKey: "inventory.removeReasonDamaged" },
  { value: "expired", labelKey: "inventory.removeReasonExpired" },
  { value: "missing", labelKey: "inventory.removeReasonMissing" },
  { value: "physical_correction", labelKey: "inventory.removeReasonPhysicalCorrection" },
  { value: "other", labelKey: "inventory.removeReasonOther" },
];

export default function RemoveStockModal({
  open,
  onClose,
  initial,
  onSuccess,
}: RemoveStockModalProps) {
  const { t, locale } = useT();
  const branches = useAppSelector((s) => s.user.branches);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);

  const [branchId, setBranchId] = useState("");
  const [medicineId, setMedicineId] = useState("");
  const [medicineLabel, setMedicineLabel] = useState("");
  const [isStripBased, setIsStripBased] = useState(false);
  const [stripsPerPack, setStripsPerPack] = useState(1);
  const [batchId, setBatchId] = useState("");
  const [unitType, setUnitType] = useState<StockUnitType>("pack");
  const [quantity, setQuantity] = useState("1");
  const [reasonCategory, setReasonCategory] =
    useState<StockRemovalReasonCategory>("damaged");
  const [reasonText, setReasonText] = useState("");
  const [notes, setNotes] = useState("");
  const [step, setStep] = useState<"form" | "confirm">("form");

  const [loadingStock, setLoadingStock] = useState(false);
  const [stockRow, setStockRow] = useState<StockRow | null>(null);
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [todayCutoffMs, setTodayCutoffMs] = useState(0);
  const [prevOpenSig, setPrevOpenSig] = useState("");

  const openSig = open
    ? `${initial?.branchId ?? ""}:${initial?.medicineId ?? ""}:${initial?.batchId ?? ""}:${initial?.defaultReason ?? ""}`
    : "";

  if (open && openSig !== prevOpenSig) {
    setPrevOpenSig(openSig);
    const defaultBranch =
      initial?.branchId || selectedBranchId || branches[0]?._id || "";
    setBranchId(defaultBranch);
    setMedicineId(initial?.medicineId ?? "");
    setMedicineLabel(initial?.medicineName ?? "");
    setIsStripBased(Boolean(initial?.isStripBased));
    setStripsPerPack(Math.max(1, initial?.stripsPerPack ?? 1));
    setBatchId(initial?.batchId ?? "");
    setUnitType(initial?.isStripBased ? "strip" : "pack");
    setQuantity("1");
    setReasonCategory(initial?.defaultReason ?? "damaged");
    setReasonText("");
    setNotes("");
    setStep("form");
    setStockRow(null);
    setBatches([]);
    setIdempotencyKey("");
  } else if (!open && prevOpenSig !== "") {
    setPrevOpenSig("");
  }

  useEffect(() => {
    if (!open || !branchId || !medicineId) {
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled) return;
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      setTodayCutoffMs(d.getTime());
      setLoadingStock(true);
      Promise.all([
        getInventoryAction({ branchId, limit: 100 }),
        getBatchesAction({ branchId, medicineId, limit: 100 }),
      ])
        .then(([invRes, batchRes]) => {
          if (cancelled) return;
          const foundStock =
            (invRes.ok ? invRes.data?.data?.data ?? [] : []).find(
              (r) => String(r.medicineId) === String(medicineId),
            ) ?? null;
          setStockRow(foundStock);
          if (foundStock?.medicine) {
            setMedicineLabel(foundStock.medicine.brandName);
            const stripFlag = Boolean(
              foundStock.isStripBased ?? foundStock.medicine.isStripBased,
            );
            const spp = Math.max(
              1,
              foundStock.stripsPerPack ?? foundStock.medicine.stripsPerPack ?? 1,
            );
            setIsStripBased(stripFlag);
            setStripsPerPack(spp);
            setUnitType((prev) =>
              stripFlag ? (prev === "pack" ? "pack" : "strip") : "pack",
            );
          }
          const batchList = (
            batchRes.ok ? batchRes.data?.data?.data ?? [] : []
          ).filter((b) => (b.remainingQuantity ?? 0) > 0);
          setBatches(batchList);
        })
        .catch(() => {
          if (!cancelled) {
            setStockRow(null);
            setBatches([]);
          }
        })
        .finally(() => {
          if (!cancelled) setLoadingStock(false);
        });
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, branchId, medicineId]);

  const selectedBatch = useMemo(
    () => batches.find((b) => b._id === batchId) ?? null,
    [batches, batchId],
  );

  const maxAvailableBase = useMemo(() => {
    if (selectedBatch) return selectedBatch.remainingQuantity;
    const totalAllBatches = batches.reduce(
      (sum, b) => sum + (b.remainingQuantity ?? 0),
      0,
    );
    if (reasonCategory === "expired") {
      return (
        totalAllBatches ||
        stockRow?.availableQuantity ||
        initial?.availableQuantity ||
        0
      );
    }
    // Fall back to non-expired batch sum when branch has >100 SKUs and medicine wasn't in the first page of getInventoryAction
    const sellableBatchSum = batches.reduce((sum, b) => {
      const expMs = b.expiryDate ? new Date(b.expiryDate).getTime() : Infinity;
      return expMs > todayCutoffMs ? sum + (b.remainingQuantity ?? 0) : sum;
    }, 0);
    return (
      stockRow?.availableQuantity ??
      initial?.availableQuantity ??
      sellableBatchSum
    );
  }, [selectedBatch, reasonCategory, batches, stockRow, initial, todayCutoffMs]);

  const parsedQty = Math.floor(Number(quantity) || 0);
  const baseQtyToRemove = useMemo(() => {
    if (parsedQty <= 0) return 0;
    if (isStripBased && stripsPerPack > 1 && unitType === "pack") {
      return parsedQty * stripsPerPack;
    }
    return parsedQty;
  }, [parsedQty, isStripBased, stripsPerPack, unitType]);

  const exceedsStock = baseQtyToRemove > maxAvailableBase;
  const needsExplanation =
    reasonCategory === "other" && reasonText.trim().length < 3;

  const canProceed =
    Boolean(branchId) &&
    Boolean(medicineId) &&
    parsedQty > 0 &&
    !exceedsStock &&
    !needsExplanation &&
    !loadingStock;

  const branchName =
    branches.find((b) => b._id === branchId)?.name ?? branchId;

  const handleMedicinePick = (med: LookupMedicine | null) => {
    if (!med) {
      setMedicineId("");
      setMedicineLabel("");
      setBatchId("");
      return;
    }
    setMedicineId(med._id);
    setMedicineLabel(med.brandName);
    setBatchId("");
    const stripFlag = Boolean(med.isStripBased);
    setIsStripBased(stripFlag);
    setStripsPerPack(Math.max(1, med.stripsPerPack ?? 1));
    setUnitType(stripFlag ? "strip" : "pack");
  };

  const handleConfirmSubmit = async () => {
    if (!canProceed || submitting) return;
    setSubmitting(true);
    try {
      const res = await removeStockAction({
        branchId,
        medicineId,
        ...(batchId ? { batchId } : {}),
        quantity: parsedQty,
        unitType: isStripBased ? unitType : "pack",
        reasonCategory,
        ...(reasonText.trim() ? { reason: reasonText.trim() } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        idempotencyKey,
      });
      if (!res.ok) {
        notify.apiError(res.error);
        setStep("form");
        return;
      }
      if (!res.data?.data) {
        notify.error(t("app.error"));
        setStep("form");
        return;
      }
      const data = res.data.data;
      const batchSummary = (data.affectedBatches ?? [])
        .map((b) => `${b.batchNumber || "—"} (-${b.quantity})`)
        .join(", ");
      notify.success(
        batchSummary
          ? `${t("inventory.removeStockSuccess")} (${batchSummary})`
          : t("inventory.removeStockSuccess"),
      );
      onSuccess?.(data);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      preventClose={submitting}
      title={t("inventory.removeStockTitle")}
      size="lg"
    >
      {step === "form" ? (
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                {t("purchase.branch")} *
              </label>
              <select
                value={branchId}
                onChange={(e) => {
                  setBranchId(e.target.value);
                  setBatchId("");
                }}
                className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                {t("pos.medicine")} *
              </label>
              {initial?.medicineId ? (
                <div className="flex h-9 items-center gap-2 rounded-xl border bg-muted/40 px-3 text-sm font-medium">
                  <FiPackage className="size-4 shrink-0 text-primary" />
                  <span className="truncate">
                    {medicineLabel || initial.medicineName}
                  </span>
                </div>
              ) : (
                <MedicinePicker
                  value={medicineId}
                  selectedLabel={medicineLabel}
                  branchId={branchId || undefined}
                  onSelect={handleMedicinePick}
                  placeholder={t("inventory.selectMedicine")}
                />
              )}
            </div>
          </div>

          {branchId && medicineId && (
            <div className="rounded-xl border bg-muted/30 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-muted-foreground">
                  {t("inventory.currentAvailable")}:
                </span>
                {loadingStock ? (
                  <span className="text-muted-foreground">{t("app.loading")}</span>
                ) : (
                  <span className="num font-bold text-foreground">
                    {maxAvailableBase}{" "}
                    {isStripBased ? t("pos.unitStrip") : t("pos.unitPack")}
                    {isStripBased && stripsPerPack > 1 && (
                      <span className="ms-1.5 font-normal text-muted-foreground">
                        ({Math.floor(maxAvailableBase / stripsPerPack)}{" "}
                        {t("pos.unitPack")} + {maxAvailableBase % stripsPerPack}{" "}
                        {t("pos.unitStrip")})
                      </span>
                    )}
                  </span>
                )}
              </div>

              {batches.length > 0 && (
                <div className="mt-2.5">
                  <label className="mb-1 block text-xs font-medium text-muted-foreground">
                    {t("inventory.selectBatchOptional")}
                  </label>
                  <select
                    value={batchId}
                    onChange={(e) => setBatchId(e.target.value)}
                    className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs"
                  >
                    <option value="">{t("inventory.autoFefoBatches")}</option>
                    {batches.map((b) => {
                      const isExp =
                        todayCutoffMs > 0 &&
                        new Date(b.expiryDate).getTime() <= todayCutoffMs;
                      return (
                        <option key={b._id} value={b._id}>
                          {b.batchNumber} — {t("inventory.availableQty")}:{" "}
                          {b.remainingQuantity} — {t("purchase.expiryDate")}:{" "}
                          {formatDate(b.expiryDate, locale)}
                          {isExp ? ` (${t("inventory.expiredBucket")})` : ""}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                {t("inventory.quantityToRemove")} *
              </label>
              <input
                type="number"
                min={1}
                step={1}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="num h-9 w-full rounded-xl border border-input bg-background px-3 text-sm"
              />
            </div>

            {isStripBased && stripsPerPack > 1 && (
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  {t("inventory.removalUnit")}
                </label>
                <select
                  value={unitType}
                  onChange={(e) => setUnitType(e.target.value as StockUnitType)}
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm"
                >
                  <option value="strip">{t("pos.unitStrip")}</option>
                  <option value="pack">
                    {t("pos.unitPack")} ({stripsPerPack} {t("pos.unitStrip")})
                  </option>
                </select>
              </div>
            )}

            <div className={isStripBased && stripsPerPack > 1 ? "" : "sm:col-span-2"}>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                {t("inventory.removalReason")} *
              </label>
              <select
                value={reasonCategory}
                onChange={(e) =>
                  setReasonCategory(e.target.value as StockRemovalReasonCategory)
                }
                className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                {REASONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {t(r.labelKey)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {exceedsStock && branchId && medicineId && !loadingStock && (
            <div className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              <FiAlertTriangle className="size-4 shrink-0" />
              <span>
                {t("inventory.removeExceedsAvailable", {
                  requested: baseQtyToRemove,
                  available: maxAvailableBase,
                })}
              </span>
            </div>
          )}

          {reasonCategory === "other" && (
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                {t("inventory.removeOtherExplanation")} *
              </label>
              <input
                type="text"
                value={reasonText}
                onChange={(e) => setReasonText(e.target.value)}
                placeholder={t("inventory.removeOtherPlaceholder")}
                className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              {t("app.notes")} ({t("app.optional")})
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t("inventory.removeNotesPlaceholder")}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <AppButton variant="outline" onClick={onClose}>
              {t("app.cancel")}
            </AppButton>
            <AppButton
              variant="destructive"
              disabled={!canProceed}
              onClick={() => {
                setIdempotencyKey(
                  `rmv-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
                );
                setStep("confirm");
              }}
            >
              <FiMinusCircle className="size-4" />
              {t("inventory.reviewRemoval")}
            </AppButton>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-sm">
            <FiAlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold text-foreground">
                {t("inventory.confirmRemovalHeading")}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t("inventory.confirmRemovalHint")}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 rounded-xl border bg-muted/20 p-3.5 text-xs">
            <div>
              <span className="text-muted-foreground">{t("purchase.branch")}:</span>
              <p className="font-semibold">{branchName}</p>
            </div>
            <div>
              <span className="text-muted-foreground">{t("pos.medicine")}:</span>
              <p className="font-semibold">{medicineLabel}</p>
            </div>
            <div>
              <span className="text-muted-foreground">
                {t("inventory.quantityToRemove")}:
              </span>
              <p className="num font-bold text-destructive">
                -{parsedQty}{" "}
                {isStripBased && unitType === "pack"
                  ? `${t("pos.unitPack")} (= ${baseQtyToRemove} ${t("pos.unitStrip")})`
                  : isStripBased
                    ? t("pos.unitStrip")
                    : t("pos.unitPack")}
              </p>
            </div>
            <div>
              <span className="text-muted-foreground">
                {t("inventory.remainingAfter")}:
              </span>
              <p className="num font-semibold">
                {Math.max(0, maxAvailableBase - baseQtyToRemove)}
              </p>
            </div>
            <div>
              <span className="text-muted-foreground">
                {t("inventory.removalReason")}:
              </span>
              <p className="font-semibold">
                {t(
                  REASONS.find((r) => r.value === reasonCategory)?.labelKey ??
                    "inventory.removeReasonOther",
                )}
              </p>
            </div>
            <div>
              <span className="text-muted-foreground">
                {t("purchase.batchNumber")}:
              </span>
              <p className="font-semibold">
                {selectedBatch
                  ? selectedBatch.batchNumber
                  : t("inventory.autoFefoBatches")}
              </p>
            </div>
            {(reasonText.trim() || notes.trim()) && (
              <div className="col-span-2">
                <span className="text-muted-foreground">{t("app.notes")}:</span>
                <p className="font-medium">
                  {[reasonText.trim(), notes.trim()].filter(Boolean).join(" — ")}
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            <AppButton
              variant="outline"
              disabled={submitting}
              onClick={() => setStep("form")}
            >
              {t("app.back")}
            </AppButton>
            <AppButton
              variant="destructive"
              loading={submitting}
              onClick={handleConfirmSubmit}
            >
              <FiCheckCircle className="size-4" />
              {t("inventory.confirmRemoveStock")}
            </AppButton>
          </div>
        </div>
      )}
    </Modal>
  );
}
