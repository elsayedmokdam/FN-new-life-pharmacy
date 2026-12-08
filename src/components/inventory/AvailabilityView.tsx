"use client";

import { useState, useTransition } from "react";
import { FiMapPin, FiSearch, FiTruck } from "react-icons/fi";
import AppButton from "@/components/shared/app-button/AppButton";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import SegmentedTabs from "@/components/shared/segmented-tabs/SegmentedTabs";
import TransfersWorkbench from "./TransfersWorkbench";
import Money from "@/components/shared/money/Money";
import Modal from "@/components/shared/modal/Modal";
import IsEmpty from "@/components/shared/is-empty/IsEmpty";
import BarcodeScanButton from "@/components/shared/barcode-scanner/BarcodeScanButton";
import CameraScannerDialog from "@/components/shared/barcode-scanner/CameraScannerDialog";
import { useT } from "@/i18n/LocaleProvider";
import { formatDate } from "@/lib/format";
import { useAppSelector } from "@/redux/store/hooks";
import {
  getAvailabilityAction,
  requestTransferAction,
} from "@/services/actions/inventory.action";
import { notify } from "@/services/utils/helpers/alerts";
import type { CrossBranchAvailabilityItem } from "@/services/types/inventory_interface";

export default function AvailabilityView() {
  const { t, locale } = useT();
  const branches = useAppSelector((s) => s.user.branches);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);

  const [tab, setTab] = useState<"availability" | "transfers">("availability");
  const [query, setQuery] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [results, setResults] = useState<CrossBranchAvailabilityItem[] | null>(
    null,
  );
  const [pending, startTransition] = useTransition();

  // Request transfer modal
  const [transferDraft, setTransferDraft] = useState<{
    medicineId: string;
    brandName: string;
    sourceBranchId: string;
    sourceBranchName: string;
    maxQty: number;
  } | null>(null);
  const [destBranchId, setDestBranchId] = useState("");
  const [transferQty, setTransferQty] = useState(1);
  const [transferReason, setTransferReason] = useState("");
  const [submittingTransfer, setSubmittingTransfer] = useState(false);

  const runSearch = (term: string, isBarcode = false) => {
    const q = term.trim();
    if (q.length < 2) return;
    startTransition(async () => {
      const res = await getAvailabilityAction(
        isBarcode ? { barcode: q } : { search: q },
      );
      if (!res.ok) return notify.apiError(res.error);
      setResults(res.data.data);
    });
  };

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(query, false);
  };

  const openTransferRequest = (
    med: CrossBranchAvailabilityItem,
    src: CrossBranchAvailabilityItem["branches"][number],
  ) => {
    const defaultDst =
      branches.find(
        (b) => b._id !== src.branchId && b._id === selectedBranchId,
      )?._id ||
      branches.find((b) => b._id !== src.branchId)?._id ||
      "";
    setDestBranchId(defaultDst);
    setTransferQty(1);
    setTransferReason("");
    setTransferDraft({
      medicineId: med.medicineId,
      brandName: med.brandName,
      sourceBranchId: src.branchId,
      sourceBranchName: src.branchName,
      maxQty: src.availableQuantity,
    });
  };

  const submitTransferRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferDraft || !destBranchId) return;
    setSubmittingTransfer(true);
    try {
      const res = await requestTransferAction({
        sourceBranchId: transferDraft.sourceBranchId,
        destinationBranchId: destBranchId,
        items: [{ medicineId: transferDraft.medicineId, quantity: transferQty }],
        reason: transferReason.trim() || undefined,
      });
      if (!res.ok) return notify.apiError(res.error);
      notify.success(t("transfer.requestedSuccess"));
      setTransferDraft(null);
      setTab("transfers");
    } finally {
      setSubmittingTransfer(false);
    }
  };

  return (
    <div className="space-y-5 p-4 lg:p-6">
      <SegmentedTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "availability", label: t("transfer.tabAvailability") },
          { value: "transfers", label: t("transfer.tabTransfers") },
        ]}
      />

      {tab === "availability" ? (
        <>
          <form
            onSubmit={onSearch}
            className="flex max-w-2xl flex-wrap gap-2 rounded-2xl border border-border bg-card p-4 shadow-sm"
          >
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("pos.scanPlaceholder")}
              className="h-10 min-w-[200px] flex-1 rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-ring"
            />
            <BarcodeScanButton
              icon="camera"
              onClick={() => setCameraOpen(true)}
            />
            <AppButton type="submit" loading={pending}>
              <FiSearch className="size-4" />
              {t("app.search")}
            </AppButton>
          </form>

          <CameraScannerDialog
            open={cameraOpen}
            onClose={() => setCameraOpen(false)}
            onDetect={(code) => {
              setQuery(code);
              runSearch(code, true);
            }}
          />

          {results && results.length === 0 && (
            <IsEmpty message={t("app.noData")} />
          )}

          {results && results.length > 0 && (
            <div className="space-y-4">
              {results.map((med) => (
                <div
                  key={med.medicineId}
                  className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold">
                        {med.brandName}
                        {med.brandNameAr ? ` · ${med.brandNameAr}` : ""}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {med.genericName || "—"} · {med.barcode || "—"}
                        {med.concentration ? ` · ${med.concentration}` : ""}
                      </p>
                    </div>
                    <StatusBadge
                      value={
                        med.totalAcrossBranches > 0
                          ? "in_stock"
                          : "out_of_stock"
                      }
                      label={`${t("inventory.totalAcrossBranches")}: ${med.totalAcrossBranches}`}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {med.branches.map((b) => (
                      <div
                        key={b.branchId}
                        className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-muted/30 p-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-sm font-semibold">
                              <FiMapPin className="size-3.5 shrink-0 text-main-color" />
                              <span className="truncate">{b.branchName}</span>
                            </div>
                            <div className="num text-[11px] text-muted-foreground">
                              {b.phone || "—"}
                            </div>
                          </div>
                          <StatusBadge
                            value={
                              b.stockStatus ||
                              (b.availableQuantity > 0
                                ? "in_stock"
                                : "out_of_stock")
                            }
                            label={
                              b.stockStatus === "expired_only"
                                ? `${t("status.expired_only")} (${b.expiredStockQuantity ?? 0})`
                                : String(b.availableQuantity)
                            }
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
                          <div className="flex items-center gap-2">
                            {typeof b.sellingPriceMinor === "number" &&
                              b.sellingPriceMinor > 0 && (
                                <Money minor={b.sellingPriceMinor} />
                              )}
                            {b.nearestExpiryDate && (
                              <span>
                                {t("inventory.nearestExpiry")}:{" "}
                                {formatDate(b.nearestExpiryDate, locale)}
                              </span>
                            )}
                          </div>
                          {b.availableQuantity > 0 &&
                            branches.some((ub) => ub._id !== b.branchId) && (
                            <AppButton
                              size="sm"
                              variant="outline"
                              onClick={() => openTransferRequest(med, b)}
                            >
                              <FiTruck className="size-3" />
                              {t("transfer.requestBtn")}
                            </AppButton>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <TransfersWorkbench />
      )}

      {/* Request Transfer Modal */}
      <Modal
        open={!!transferDraft}
        onClose={() => setTransferDraft(null)}
        title={t("transfer.requestTitle")}
        size="sm"
      >
        {transferDraft && (
          <form onSubmit={submitTransferRequest} className="space-y-4">
            <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs">
              <div className="font-bold">{transferDraft.brandName}</div>
              <div className="text-muted-foreground">
                {t("transfer.sourceBranch")}: {transferDraft.sourceBranchName} (
                {t("inventory.availableQty")}: {transferDraft.maxQty})
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-muted-foreground">
                {t("transfer.destBranch")} *
              </label>
              <select
                required
                value={destBranchId}
                onChange={(e) => setDestBranchId(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="">{t("transfer.destBranch")}...</option>
                {branches
                  .filter((b) => b._id !== transferDraft.sourceBranchId)
                  .map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-muted-foreground">
                {t("pos.qty")} *
              </label>
              <input
                type="number"
                required
                min={1}
                max={transferDraft.maxQty}
                value={transferQty}
                onChange={(e) =>
                  setTransferQty(
                    Math.min(
                      transferDraft.maxQty,
                      Math.max(1, Number(e.target.value) || 1),
                    ),
                  )
                }
                className="num h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              />
            </div>

            <input
              value={transferReason}
              onChange={(e) => setTransferReason(e.target.value)}
              placeholder={t("app.reason")}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            />

            <div className="flex justify-end gap-2">
              <AppButton
                type="button"
                variant="outline"
                onClick={() => setTransferDraft(null)}
              >
                {t("app.cancel")}
              </AppButton>
              <AppButton type="submit" loading={submittingTransfer}>
                {t("transfer.requestBtn")}
              </AppButton>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
