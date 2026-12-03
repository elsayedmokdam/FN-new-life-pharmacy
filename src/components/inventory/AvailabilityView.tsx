"use client";

import { useEffect, useState, useTransition } from "react";
import {
  FiArrowRight,
  FiCheckCircle,
  FiMapPin,
  FiSearch,
  FiSlash,
  FiTruck,
} from "react-icons/fi";
import AppButton from "@/components/shared/app-button/AppButton";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import SegmentedTabs from "@/components/shared/segmented-tabs/SegmentedTabs";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import Money from "@/components/shared/money/Money";
import Modal from "@/components/shared/modal/Modal";
import ReasonDialog from "@/components/shared/modal/ReasonDialog";
import IsEmpty from "@/components/shared/is-empty/IsEmpty";
import BarcodeScanButton from "@/components/shared/barcode-scanner/BarcodeScanButton";
import CameraScannerDialog from "@/components/shared/barcode-scanner/CameraScannerDialog";
import { useT } from "@/i18n/LocaleProvider";
import { formatDate, formatDateTime } from "@/lib/format";
import { useAppSelector } from "@/redux/store/hooks";
import {
  approveTransferAction,
  completeTransferAction,
  getAvailabilityAction,
  getTransfersAction,
  rejectTransferAction,
  requestTransferAction,
} from "@/services/actions/inventory.action";
import { confirmDialog, notify } from "@/services/utils/helpers/alerts";
import type { Paginated } from "@/services/types/api_interface";
import type {
  CrossBranchAvailabilityItem,
  StockTransfer,
} from "@/services/types/inventory_interface";

const EMPTY_TRANSFERS: Paginated<StockTransfer> = {
  count: 0,
  data: [],
  meta: { page: 1, limit: 25, total: 0, totalPages: 1 },
};

export default function AvailabilityView() {
  const { t, locale } = useT();
  const profile = useAppSelector((s) => s.user.profile);
  const branches = useAppSelector((s) => s.user.branches);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);
  const isOwner = profile?.role === "owner";
  const canApproveTransfers =
    isOwner ||
    Boolean(profile?.permissions?.canApproveTransfers) ||
    Boolean(profile?.permissions?.canManageTransfers);

  const [tab, setTab] = useState<"availability" | "transfers">("availability");
  const [query, setQuery] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [results, setResults] = useState<CrossBranchAvailabilityItem[] | null>(
    null,
  );
  const [pending, startTransition] = useTransition();

  // Transfers state
  const [transfers, setTransfers] =
    useState<Paginated<StockTransfer>>(EMPTY_TRANSFERS);
  const [transferPage, setTransferPage] = useState(1);
  const [rejectTarget, setRejectTarget] = useState<StockTransfer | null>(null);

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

  const loadTransfers = (nextPage = transferPage) => {
    startTransition(async () => {
      const res = await getTransfersAction({
        page: nextPage,
        limit: 25,
        branchId: selectedBranchId || undefined,
      });
      if (res.ok) setTransfers(res.data.data);
      else notify.apiError(res.error);
    });
  };

  useEffect(() => {
    if (tab === "transfers") loadTransfers(transferPage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, transferPage, selectedBranchId]);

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
      loadTransfers(1);
    } finally {
      setSubmittingTransfer(false);
    }
  };

  const handleApproveTransfer = (tr: StockTransfer) => {
    startTransition(async () => {
      const res = await approveTransferAction(tr._id);
      if (!res.ok) return notify.apiError(res.error);
      notify.success(t("transfer.approvedSuccess"));
      loadTransfers();
    });
  };

  const handleCompleteTransfer = async (tr: StockTransfer) => {
    const ok = await confirmDialog({
      title: tr.transferNumber,
      text: t("transfer.confirmComplete"),
      confirmText: t("app.confirm"),
      cancelText: t("app.cancel"),
      danger: false,
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await completeTransferAction(tr._id);
      if (!res.ok) return notify.apiError(res.error);
      notify.success(t("transfer.completedSuccess"));
      loadTransfers();
    });
  };

  const handleRejectConfirm = async (reason: string) => {
    if (!rejectTarget) return;
    const res = await rejectTransferAction(rejectTarget._id, reason);
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("app.updatedSuccess"));
    setRejectTarget(null);
    loadTransfers();
  };

  const transferColumns: Column<StockTransfer>[] = [
    {
      key: "transferNumber",
      header: t("transfer.transferNumber"),
      cell: (tr) => (
        <span className="font-mono font-semibold">{tr.transferNumber}</span>
      ),
    },
    {
      key: "route",
      header: `${t("transfer.sourceBranch")} → ${t("transfer.destBranch")}`,
      cell: (tr) => (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium">
          <span>{tr.sourceBranchId?.name || "—"}</span>
          <FiArrowRight className="size-3 text-muted-foreground" />
          <span className="font-bold">{tr.destinationBranchId?.name || "—"}</span>
        </span>
      ),
    },
    {
      key: "items",
      header: t("pos.medicine"),
      cell: (tr) => (
        <div className="space-y-0.5 text-xs">
          {tr.items.map((it, i) => (
            <div key={i}>
              <span className="font-semibold">{it.medicineNameSnapshot}</span>{" "}
              <span className="num text-muted-foreground">×{it.quantity}</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      key: "status",
      header: t("app.status"),
      cell: (tr) => <StatusBadge value={tr.status} />,
    },
    {
      key: "createdAt",
      header: t("app.date"),
      cell: (tr) => (
        <span className="text-xs">
          {tr.createdAt ? formatDateTime(tr.createdAt, locale) : "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: t("app.actions"),
      align: "end",
      cell: (tr) =>
        canApproveTransfers &&
        (tr.status === "requested" || tr.status === "approved") ? (
          <div className="flex flex-wrap justify-end gap-1.5">
            {tr.status === "requested" && (
              <AppButton
                size="sm"
                variant="outline"
                onClick={() => handleApproveTransfer(tr)}
              >
                <FiCheckCircle className="size-3.5" />
                {t("transfer.approve")}
              </AppButton>
            )}
            <AppButton size="sm" onClick={() => handleCompleteTransfer(tr)}>
              <FiTruck className="size-3.5" />
              {t("transfer.complete")}
            </AppButton>
            <AppButton
              size="sm"
              variant="outline"
              title={t("transfer.reject")}
              onClick={() => setRejectTarget(tr)}
            >
              <FiSlash className="size-3.5 text-amber-600" />
            </AppButton>
          </div>
        ) : null,
    },
  ];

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
                          {b.availableQuantity > 0 && branches.length > 1 && (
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
        <div className="space-y-4">
          <DataTable
            columns={transferColumns}
            rows={transfers.data}
            rowKey={(r) => r._id}
            loading={pending}
            storageKey="branch-stock-transfers"
          />
          <TablePagination meta={transfers.meta} onPage={setTransferPage} />
        </div>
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

      <ReasonDialog
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        title={`${t("transfer.reject")} — ${rejectTarget?.transferNumber ?? ""}`}
        label={t("transfer.rejectReason")}
        confirmText={t("transfer.reject")}
        onConfirm={handleRejectConfirm}
      />
    </div>
  );
}
