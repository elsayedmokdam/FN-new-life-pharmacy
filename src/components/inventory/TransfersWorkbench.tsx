"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FiAlertTriangle,
  FiCheck,
  FiCheckCircle,
  FiEye,
  FiPackage,
  FiPlus,
  FiPrinter,
  FiSend,
  FiTrash2,
  FiTruck,
  FiX,
  FiXCircle,
} from "react-icons/fi";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import SearchInput from "@/components/shared/search-input/SearchInput";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import Modal from "@/components/shared/modal/Modal";
import AppButton from "@/components/shared/app-button/AppButton";
import MedicinePicker from "@/components/shared/medicine-picker/MedicinePicker";
import SegmentedTabs from "@/components/shared/segmented-tabs/SegmentedTabs";
import { useT } from "@/i18n/LocaleProvider";
import { useAppSelector } from "@/redux/store/hooks";
import { invalidateAfterMutation } from "@/lib/cacheInvalidation";
import { formatDate, formatDateTime } from "@/lib/format";
import {
  approveTransferAction,
  cancelTransferAction,
  dispatchTransferAction,
  getInventoryAction,
  getTransferByIdAction,
  getTransfersAction,
  receiveTransferAction,
  rejectTransferAction,
  requestTransferAction,
  resolveTransferDiscrepancyAction,
  submitDraftTransferAction,
} from "@/services/actions/inventory.action";
import { notify } from "@/services/utils/helpers/alerts";
import type { Paginated } from "@/services/types/api_interface";
import type {
  StockTransfer,
  StockUnitType,
  TransferDiscrepancy,
  TransferDiscrepancyResolution,
  TransferStatus,
} from "@/services/types/inventory_interface";
import type { LookupMedicine } from "@/services/types/medicine_interface";

interface DraftTransferLine {
  medicineId: string;
  brandName: string;
  availableQuantity: number;
  isStripBased: boolean;
  stripsPerPack: number;
  quantity: number;
  unitType: StockUnitType;
}

interface ReceiveLineInput {
  medicineId: string;
  medicineName: string;
  dispatchedQuantity: number;
  alreadyReceived: number;
  alreadyDiscrepancy: number;
  remainingOpen: number;
  receivedQuantity: string;
  damagedQuantity: string;
  missingQuantity: string;
  discrepancyReason: string;
}

export default function TransfersWorkbench() {
  const { t, locale } = useT();
  const profile = useAppSelector((s) => s.user.profile);
  const branches = useAppSelector((s) => s.user.branches);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);

  const isOwner = profile?.role === "owner";
  const canApprove =
    isOwner ||
    Boolean(profile?.permissions?.canApproveTransfers) ||
    Boolean(profile?.permissions?.canManageTransfers);
  const canRequest =
    isOwner ||
    profile?.permissions?.canRequestTransfers !== false ||
    Boolean(profile?.permissions?.canManageTransfers);

  const [viewTab, setViewTab] = useState<
    | "all"
    | "outgoing"
    | "incoming"
    | "in_transit"
    | "partially_received"
    | "completed"
    | "closed"
  >("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [transfers, setTransfers] = useState<Paginated<StockTransfer>>({
    count: 0,
    data: [],
    meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
  });

  // Create Transfer modal
  const [createOpen, setCreateOpen] = useState(false);
  const [sourceBranchId, setSourceBranchId] = useState("");
  const [destinationBranchId, setDestinationBranchId] = useState("");
  const [referenceCode, setReferenceCode] = useState("");
  const [transferNotes, setTransferNotes] = useState("");
  const [transferReason, setTransferReason] = useState("");
  const [draftLines, setDraftLines] = useState<DraftTransferLine[]>([]);
  const [pickerMedId, setPickerMedId] = useState("");
  const [pickerLabel, setPickerLabel] = useState("");
  const [createStep, setCreateStep] = useState<"edit" | "review">("edit");
  const [creating, setCreating] = useState(false);
  const [createIdemKey, setCreateIdemKey] = useState("");

  // Detail modal
  const [detailTransfer, setDetailTransfer] = useState<StockTransfer | null>(
    null,
  );
  const [detailLoading, setDetailLoading] = useState(false);

  // Receive modal
  const [receiveTarget, setReceiveTarget] = useState<StockTransfer | null>(null);
  const [receiveLines, setReceiveLines] = useState<ReceiveLineInput[]>([]);
  const [receiveNotes, setReceiveNotes] = useState("");
  const [receiving, setReceiving] = useState(false);
  const [receiveIdemKey, setReceiveIdemKey] = useState("");

  // Action reason dialog (Reject / Cancel)
  const [reasonAction, setReasonAction] = useState<{
    mode: "reject" | "cancel";
    transfer: StockTransfer;
  } | null>(null);
  const [actionReason, setActionReason] = useState("");
  const [acting, setActing] = useState(false);

  // Discrepancy resolution modal
  const [resolveTarget, setResolveTarget] = useState<{
    transferId: string;
    discrepancy: TransferDiscrepancy;
  } | null>(null);
  const [resolutionType, setResolutionType] =
    useState<TransferDiscrepancyResolution>("write_off");
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [resolving, setResolving] = useState(false);

  const loadTransfers = useCallback(async () => {
    setLoading(true);
    try {
      const statusMap: Record<string, TransferStatus | undefined> = {
        in_transit: "in_transit",
        partially_received: "partially_received",
        completed: "completed",
      };
      const direction =
        viewTab === "outgoing"
          ? "outgoing"
          : viewTab === "incoming"
            ? "incoming"
            : "all";
      const res = await getTransfersAction({
        page,
        limit: 20,
        branchId: selectedBranchId || undefined,
        direction,
        status: statusMap[viewTab],
        search: search.trim() || undefined,
      });
      if (res.ok && res.data?.data) {
        let list = res.data.data.data ?? [];
        if (viewTab === "closed") {
          list = list.filter(
            (x) => x.status === "cancelled" || x.status === "rejected",
          );
        }
        setTransfers({ ...res.data.data, data: list });
      }
    } finally {
      setLoading(false);
    }
  }, [page, selectedBranchId, viewTab, search]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      if (!cancelled) void loadTransfers();
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [loadTransfers]);

  const openCreateModal = () => {
    const active = branches.filter((b) => b.status !== "inactive");
    const src = selectedBranchId || active[0]?._id || "";
    const dst = active.find((b) => b._id !== src)?._id || "";
    setSourceBranchId(src);
    setDestinationBranchId(dst);
    setReferenceCode("");
    setTransferNotes("");
    setTransferReason("");
    setDraftLines([]);
    setPickerMedId("");
    setPickerLabel("");
    setCreateStep("edit");
    setCreateIdemKey(
      `trf-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    );
    setCreateOpen(true);
  };

  const handleAddMedicineToDraft = async (med: LookupMedicine | null) => {
    if (!med) {
      setPickerMedId("");
      setPickerLabel("");
      return;
    }
    if (!sourceBranchId) {
      notify.error(t("transfers.selectSourceFirst"));
      return;
    }
    if (draftLines.some((l) => l.medicineId === med._id)) {
      notify.error(t("transfers.duplicateItem"));
      return;
    }

    let availableQuantity = med.availableQuantity ?? 0;
    if (availableQuantity <= 0) {
      const invRes = await getInventoryAction({
        branchId: sourceBranchId,
        limit: 100,
      });
      const row = (invRes.ok ? invRes.data?.data?.data ?? [] : []).find(
        (r) => String(r.medicineId) === String(med._id),
      );
      availableQuantity = row?.availableQuantity ?? 0;
    }

    if (availableQuantity <= 0) {
      notify.error(t("transfers.noSourceStock"));
      return;
    }

    const isStrip = Boolean(med.isStripBased);
    const spp = Math.max(1, med.stripsPerPack ?? 1);
    setDraftLines((prev) => [
      ...prev,
      {
        medicineId: med._id,
        brandName: med.brandName,
        availableQuantity,
        isStripBased: isStrip,
        stripsPerPack: spp,
        quantity: 1,
        unitType: isStrip ? "strip" : "pack",
      },
    ]);
    setPickerMedId("");
    setPickerLabel("");
  };

  const getLineBaseQty = (line: DraftTransferLine) =>
    line.isStripBased && line.stripsPerPack > 1 && line.unitType === "pack"
      ? line.quantity * line.stripsPerPack
      : line.quantity;

  const createValid = useMemo(() => {
    if (!sourceBranchId || !destinationBranchId) return false;
    if (sourceBranchId === destinationBranchId) return false;
    if (!draftLines.length) return false;
    return draftLines.every(
      (l) => l.quantity > 0 && getLineBaseQty(l) <= l.availableQuantity,
    );
  }, [sourceBranchId, destinationBranchId, draftLines]);

  const handleSubmitCreate = async (mode: "draft" | "request" | "dispatch") => {
    if (!createValid || creating) return;
    setCreating(true);
    try {
      const res = await requestTransferAction({
        sourceBranchId,
        destinationBranchId,
        items: draftLines.map((l) => ({
          medicineId: l.medicineId,
          quantity: l.quantity,
          unitType: l.isStripBased ? l.unitType : "pack",
        })),
        ...(referenceCode.trim() ? { referenceCode: referenceCode.trim() } : {}),
        ...(transferReason.trim() ? { reason: transferReason.trim() } : {}),
        ...(transferNotes.trim() ? { notes: transferNotes.trim() } : {}),
        saveAsDraft: mode === "draft",
        idempotencyKey: createIdemKey,
      });
      if (!res.ok) {
        notify.apiError(res.error);
        return;
      }
      if (!res.data?.data) {
        notify.error(t("app.error"));
        return;
      }
      const created = res.data.data;
      if (mode === "dispatch" && canApprove) {
        const dRes = await dispatchTransferAction(created._id, {
          idempotencyKey: `disp-${created._id}`,
        });
        if (!dRes.ok) {
          notify.apiError(dRes.error);
        } else {
          notify.success(t("transfers.dispatchedSuccess"));
        }
      } else {
        notify.success(
          mode === "draft"
            ? t("transfers.draftSavedSuccess")
            : t("transfers.createdSuccess"),
        );
      }
      invalidateAfterMutation("inventory_mutated");
      setCreateOpen(false);
      await loadTransfers();
    } finally {
      setCreating(false);
    }
  };

  const openDetail = async (tr: StockTransfer) => {
    setDetailTransfer(tr);
    setDetailLoading(true);
    try {
      const res = await getTransferByIdAction(tr._id);
      if (res.ok && res.data?.data) {
        setDetailTransfer(res.data.data);
      }
    } finally {
      setDetailLoading(false);
    }
  };

  const openReceiveModal = (tr: StockTransfer) => {
    const lines: ReceiveLineInput[] = (tr.items ?? [])
      .map((it) => {
        const dispatched = it.dispatchedQuantity ?? it.quantity;
        const rec = it.receivedQuantity ?? 0;
        const disc = it.discrepancyQuantity ?? 0;
        const remaining = Math.max(0, dispatched - rec - disc);
        return {
          medicineId: String(it.medicineId),
          medicineName: it.medicineNameSnapshot,
          dispatchedQuantity: dispatched,
          alreadyReceived: rec,
          alreadyDiscrepancy: disc,
          remainingOpen: remaining,
          receivedQuantity: String(remaining),
          damagedQuantity: "0",
          missingQuantity: "0",
          discrepancyReason: "",
        };
      })
      .filter((l) => l.remainingOpen > 0);
    setReceiveTarget(tr);
    setReceiveLines(lines);
    setReceiveNotes("");
    setReceiveIdemKey(
      `rcv-${tr._id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    );
  };

  const handleConfirmReceive = async () => {
    if (!receiveTarget || receiving) return;
    setReceiving(true);
    try {
      const payloadItems = receiveLines.map((l) => ({
        medicineId: l.medicineId,
        receivedQuantity: Math.max(0, Math.floor(Number(l.receivedQuantity) || 0)),
        damagedQuantity: Math.max(0, Math.floor(Number(l.damagedQuantity) || 0)),
        missingQuantity: Math.max(0, Math.floor(Number(l.missingQuantity) || 0)),
        ...(l.discrepancyReason.trim()
          ? { discrepancyReason: l.discrepancyReason.trim() }
          : {}),
      }));
      const res = await receiveTransferAction(receiveTarget._id, {
        items: payloadItems,
        ...(receiveNotes.trim() ? { notes: receiveNotes.trim() } : {}),
        idempotencyKey: receiveIdemKey,
      });
      if (!res.ok) {
        notify.apiError(res.error);
        return;
      }
      if (!res.data?.data) {
        notify.error(t("app.error"));
        return;
      }
      notify.success(t("transfers.receivedSuccess"));
      invalidateAfterMutation("inventory_mutated");
      setReceiveTarget(null);
      if (detailTransfer?._id === receiveTarget._id) {
        setDetailTransfer(res.data.data);
      }
      await loadTransfers();
    } finally {
      setReceiving(false);
    }
  };

  const runQuickTransition = async (
    tr: StockTransfer,
    action: "submit" | "approve" | "dispatch",
  ) => {
    setActing(true);
    try {
      const res =
        action === "submit"
          ? await submitDraftTransferAction(tr._id)
          : action === "approve"
            ? await approveTransferAction(tr._id)
            : await dispatchTransferAction(tr._id, {
                idempotencyKey: `disp-${tr._id}-${Date.now()}`,
              });
      if (!res.ok) {
        notify.apiError(res.error);
        return;
      }
      if (!res.data?.data) {
        notify.error(t("app.error"));
        return;
      }
      notify.success(
        action === "dispatch"
          ? t("transfers.dispatchedSuccess")
          : t("app.savedSuccess"),
      );
      invalidateAfterMutation("inventory_mutated");
      if (detailTransfer?._id === tr._id) {
        setDetailTransfer(res.data.data);
      }
      await loadTransfers();
    } finally {
      setActing(false);
    }
  };

  const handleConfirmReasonAction = async () => {
    if (!reasonAction || actionReason.trim().length < 3 || acting) return;
    setActing(true);
    try {
      const res =
        reasonAction.mode === "reject"
          ? await rejectTransferAction(
              reasonAction.transfer._id,
              actionReason.trim(),
            )
          : await cancelTransferAction(
              reasonAction.transfer._id,
              actionReason.trim(),
            );
      if (!res.ok) {
        notify.apiError(res.error);
        return;
      }
      if (!res.data?.data) {
        notify.error(t("app.error"));
        return;
      }
      notify.success(
        reasonAction.mode === "reject"
          ? t("transfers.rejectedSuccess")
          : t("transfers.cancelledSuccess"),
      );
      invalidateAfterMutation("inventory_mutated");
      if (detailTransfer?._id === reasonAction.transfer._id) {
        setDetailTransfer(res.data.data);
      }
      setReasonAction(null);
      setActionReason("");
      await loadTransfers();
    } finally {
      setActing(false);
    }
  };

  const handleConfirmResolveDiscrepancy = async () => {
    if (!resolveTarget || resolutionNotes.trim().length < 3 || resolving) return;
    setResolving(true);
    try {
      const res = await resolveTransferDiscrepancyAction(
        resolveTarget.transferId,
        resolveTarget.discrepancy._id,
        {
          resolutionType,
          resolutionNotes: resolutionNotes.trim(),
        },
      );
      if (!res.ok) {
        notify.apiError(res.error);
        return;
      }
      if (!res.data?.data) {
        notify.error(t("app.error"));
        return;
      }
      notify.success(t("transfers.discrepancyResolvedSuccess"));
      invalidateAfterMutation("inventory_mutated");
      setDetailTransfer(res.data.data);
      setResolveTarget(null);
      setResolutionNotes("");
      await loadTransfers();
    } finally {
      setResolving(false);
    }
  };

  const handlePrintTransfer = (tr: StockTransfer) => {
    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) return;
    const escapeHtml = (value: unknown) =>
      String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    const rowsHtml = (tr.items ?? [])
      .map((it) => {
        const dispatched = it.dispatchedQuantity ?? it.quantity;
        const received = it.receivedQuantity ?? 0;
        const remaining = Math.max(
          0,
          dispatched - received - (it.discrepancyQuantity ?? 0),
        );
        const batchesHtml = (it.batchAllocations ?? [])
          .map(
            (b) =>
              `${escapeHtml(b.batchNumber || "—")} (${escapeHtml(b.quantity)} · ${escapeHtml(b.expiryDate ? formatDate(b.expiryDate, locale) : "—")})`,
          )
          .join("<br/>");
        return `<tr>
          <td style="padding:6px;border:1px solid #ddd">${escapeHtml(it.medicineNameSnapshot)}</td>
          <td style="padding:6px;border:1px solid #ddd;text-align:center">${escapeHtml(it.quantity)}</td>
          <td style="padding:6px;border:1px solid #ddd;text-align:center">${escapeHtml(dispatched)}</td>
          <td style="padding:6px;border:1px solid #ddd;text-align:center">${escapeHtml(received)}</td>
          <td style="padding:6px;border:1px solid #ddd;text-align:center">${escapeHtml(remaining)}</td>
          <td style="padding:6px;border:1px solid #ddd;font-size:11px">${batchesHtml || "—"}</td>
        </tr>`;
      })
      .join("");
    win.document.write(`<!doctype html><html dir="${locale === "ar" ? "rtl" : "ltr"}">
      <head><title>${escapeHtml(tr.transferNumber)}</title>
      <style>body{font-family:system-ui,sans-serif;padding:24px;color:#111}table{width:100%;border-collapse:collapse;margin-top:16px}th{background:#f3f4f6;padding:8px;border:1px solid #ddd;font-size:12px}</style>
      </head><body>
      <h2>${escapeHtml(t("transfers.documentTitle"))} — ${escapeHtml(tr.transferNumber)}</h2>
      <p><strong>${escapeHtml(t("transfers.sourceBranch"))}:</strong> ${escapeHtml(tr.sourceBranchId?.name || "—")} &nbsp;|&nbsp;
         <strong>${escapeHtml(t("transfers.destinationBranch"))}:</strong> ${escapeHtml(tr.destinationBranchId?.name || "—")} &nbsp;|&nbsp;
         <strong>${escapeHtml(t("app.status"))}:</strong> ${escapeHtml(tr.status)}</p>
      ${tr.referenceCode ? `<p><strong>${escapeHtml(t("transfers.referenceCode"))}:</strong> ${escapeHtml(tr.referenceCode)}</p>` : ""}
      <table>
        <thead><tr>
          <th>${escapeHtml(t("pos.medicine"))}</th>
          <th>${escapeHtml(t("transfers.requestedQty"))}</th>
          <th>${escapeHtml(t("transfers.dispatchedQty"))}</th>
          <th>${escapeHtml(t("transfers.receivedQty"))}</th>
          <th>${escapeHtml(t("transfers.remainingQty"))}</th>
          <th>${escapeHtml(t("transfers.batches"))}</th>
        </tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      ${tr.notes ? `<p style="margin-top:16px"><strong>${escapeHtml(t("app.notes"))}:</strong> ${escapeHtml(tr.notes)}</p>` : ""}
      <script>window.print()</script>
      </body></html>`);
    win.document.close();
  };

  const columns: Column<StockTransfer>[] = [
    {
      key: "number",
      header: t("transfers.transferNumber"),
      cell: (r) => (
        <div>
          <span className="font-mono text-xs font-bold">{r.transferNumber}</span>
          {r.referenceCode && (
            <div className="text-[11px] text-muted-foreground">
              {r.referenceCode}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "route",
      header: `${t("transfers.sourceBranch")} / ${t("transfers.destinationBranch")}`,
      cell: (r) => (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-semibold">{r.sourceBranchId?.name || "—"}</span>
          <span className="inline-block text-muted-foreground rtl:rotate-180" aria-hidden="true">→</span>
          <span className="font-semibold">
            {r.destinationBranchId?.name || "—"}
          </span>
        </div>
      ),
    },
    {
      key: "items",
      header: t("transfers.items"),
      cell: (r) => {
        const totalReq = (r.items ?? []).reduce((s, i) => s + i.quantity, 0);
        const totalRec = (r.items ?? []).reduce(
          (s, i) => s + (i.receivedQuantity ?? 0),
          0,
        );
        return (
          <div className="text-xs">
            <span className="font-semibold">{r.items?.length ?? 0}</span>{" "}
            <span className="text-muted-foreground">
              ({totalRec}/{totalReq})
            </span>
          </div>
        );
      },
    },
    {
      key: "status",
      header: t("app.status"),
      cell: (r) => (
        <div className="flex items-center gap-1.5">
          <StatusBadge value={r.status} />
          {(r.discrepancies ?? []).some((d) => d.status === "open") && (
            <span
              title={t("transfers.openDiscrepancy")}
              className="inline-flex items-center text-amber-600"
            >
              <FiAlertTriangle className="size-3.5" />
            </span>
          )}
        </div>
      ),
    },
    {
      key: "date",
      header: t("app.date"),
      cell: (r) => (
        <span className="text-xs text-muted-foreground">
          {formatDateTime(r.createdAt, locale)}
        </span>
      ),
    },
    {
      key: "actions",
      header: t("app.actions"),
      align: "end",
      cell: (r) => (
        <div className="flex items-center justify-end gap-1">
          <AppButton
            size="sm"
            variant="ghost"
            title={t("transfers.viewDetails")}
            onClick={() => void openDetail(r)}
          >
            <FiEye className="size-3.5" />
          </AppButton>

          {r.status === "draft" && (
            <AppButton
              size="sm"
              variant="outline"
              disabled={acting}
              onClick={() => void runQuickTransition(r, "submit")}
            >
              <FiSend className="size-3.5" />
              {t("transfers.submit")}
            </AppButton>
          )}

          {canApprove && r.status === "requested" && (
            <AppButton
              size="sm"
              variant="outline"
              disabled={acting}
              onClick={() => void runQuickTransition(r, "approve")}
            >
              <FiCheck className="size-3.5" />
              {t("transfers.approve")}
            </AppButton>
          )}

          {canApprove &&
            (r.status === "approved" ||
              r.status === "requested" ||
              r.status === "draft") && (
              <AppButton
                size="sm"
                disabled={acting}
                onClick={() => void runQuickTransition(r, "dispatch")}
              >
                <FiTruck className="size-3.5" />
                {t("transfers.dispatch")}
              </AppButton>
            )}

          {(r.status === "in_transit" || r.status === "partially_received") && (
            <AppButton
              size="sm"
              variant="default"
              onClick={() => openReceiveModal(r)}
            >
              <FiCheckCircle className="size-3.5" />
              {t("transfers.receive")}
            </AppButton>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-3.5 p-3 lg:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedTabs
          value={viewTab}
          onChange={(v) => {
            setPage(1);
            setViewTab(v);
          }}
          options={[
            { value: "all", label: t("transfers.tabAll") },
            { value: "outgoing", label: t("transfers.tabOutgoing") },
            { value: "incoming", label: t("transfers.tabIncoming") },
            { value: "in_transit", label: t("status.in_transit") },
            {
              value: "partially_received",
              label: t("status.partially_received"),
            },
            { value: "completed", label: t("status.completed") },
            { value: "closed", label: t("transfers.tabClosed") },
          ]}
        />
        {canRequest && (
          <AppButton size="sm" onClick={openCreateModal}>
            <FiPlus className="size-4" />
            {t("transfers.createTransfer")}
          </AppButton>
        )}
      </div>

      <DataTable
        columns={columns}
        rows={transfers.data}
        rowKey={(r) => r._id}
        loading={loading}
        storageKey="branch-transfers"
        toolbar={
          <SearchInput
            value={search}
            onChange={(v) => {
              setPage(1);
              setSearch(v);
            }}
            placeholder={t("transfers.searchPlaceholder")}
          />
        }
      />
      <TablePagination meta={transfers.meta} onPage={setPage} />

      {/* Create Multi-Item Transfer Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t("transfers.createTransfer")}
        size="lg"
      >
        {createStep === "edit" ? (
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  {t("transfers.sourceBranch")} *
                </label>
                <select
                  value={sourceBranchId}
                  onChange={(e) => {
                    setSourceBranchId(e.target.value);
                    setDraftLines([]);
                  }}
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm"
                >
                  <option value="">{t("transfers.selectBranch")}</option>
                  {branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  {t("transfers.destinationBranch")} *
                </label>
                <select
                  value={destinationBranchId}
                  onChange={(e) => setDestinationBranchId(e.target.value)}
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm"
                >
                  <option value="">{t("transfers.selectBranch")}</option>
                  {branches
                    .filter((b) => b._id !== sourceBranchId)
                    .map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                {t("transfers.addMedicine")}
              </label>
              <MedicinePicker
                value={pickerMedId}
                selectedLabel={pickerLabel}
                branchId={sourceBranchId || undefined}
                onSelect={(m) => void handleAddMedicineToDraft(m)}
                placeholder={t("inventory.selectMedicine")}
              />
            </div>

            {draftLines.length > 0 && (
              <div className="space-y-2 rounded-xl border bg-muted/20 p-2.5">
                {draftLines.map((line, idx) => {
                  const baseQty = getLineBaseQty(line);
                  const over = baseQty > line.availableQuantity;
                  return (
                    <div
                      key={line.medicineId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-2 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold">
                          {line.brandName}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {t("inventory.currentAvailable")}:{" "}
                          <span className="num font-semibold">
                            {line.availableQuantity}
                          </span>
                          {over && (
                            <span className="ms-2 font-semibold text-destructive">
                              ({t("transfers.exceedsStock")})
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={1}
                          value={line.quantity}
                          onChange={(e) => {
                            const val = Math.max(
                              1,
                              Math.floor(Number(e.target.value) || 1),
                            );
                            setDraftLines((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, quantity: val } : x,
                              ),
                            );
                          }}
                          className="num h-8 w-20 rounded-lg border border-input bg-background px-2 text-xs"
                        />
                        {line.isStripBased && line.stripsPerPack > 1 && (
                          <select
                            value={line.unitType}
                            onChange={(e) =>
                              setDraftLines((prev) =>
                                prev.map((x, i) =>
                                  i === idx
                                    ? {
                                        ...x,
                                        unitType: e.target
                                          .value as StockUnitType,
                                      }
                                    : x,
                                ),
                              )
                            }
                            className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                          >
                            <option value="strip">{t("pos.unitStrip")}</option>
                            <option value="pack">{t("pos.unitPack")}</option>
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setDraftLines((prev) =>
                              prev.filter((_, i) => i !== idx),
                            )
                          }
                          className="rounded-lg p-1.5 text-destructive hover:bg-destructive/10"
                        >
                          <FiTrash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  {t("transfers.referenceCode")} ({t("app.optional")})
                </label>
                <input
                  type="text"
                  value={referenceCode}
                  onChange={(e) => setReferenceCode(e.target.value)}
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  {t("app.reason")} ({t("app.optional")})
                </label>
                <input
                  type="text"
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                {t("app.notes")} ({t("app.optional")})
              </label>
              <textarea
                rows={2}
                value={transferNotes}
                onChange={(e) => setTransferNotes(e.target.value)}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2">
              <AppButton
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                {t("app.cancel")}
              </AppButton>
              <AppButton
                disabled={!createValid}
                onClick={() => setCreateStep("review")}
              >
                {t("transfers.reviewTransfer")}
              </AppButton>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border bg-muted/20 p-3 text-xs">
              <div className="flex flex-wrap justify-between gap-2">
                <span>
                  <strong>{t("transfers.sourceBranch")}:</strong>{" "}
                  {branches.find((b) => b._id === sourceBranchId)?.name}
                </span>
                <span>
                  <strong>{t("transfers.destinationBranch")}:</strong>{" "}
                  {branches.find((b) => b._id === destinationBranchId)?.name}
                </span>
              </div>
              <div className="mt-2 divide-y divide-border">
                {draftLines.map((l) => (
                  <div
                    key={l.medicineId}
                    className="flex justify-between py-1.5"
                  >
                    <span className="font-medium">{l.brandName}</span>
                    <span className="num font-bold">
                      {l.quantity}{" "}
                      {l.isStripBased
                        ? l.unitType === "pack"
                          ? `${t("pos.unitPack")} (${getLineBaseQty(l)} ${t("pos.unitStrip")})`
                          : t("pos.unitStrip")
                        : t("pos.unitPack")}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <AppButton
                variant="outline"
                disabled={creating}
                onClick={() => setCreateStep("edit")}
              >
                {t("app.back")}
              </AppButton>
              <AppButton
                variant="outline"
                loading={creating}
                onClick={() => void handleSubmitCreate("draft")}
              >
                {t("transfers.saveAsDraft")}
              </AppButton>
              <AppButton
                variant="secondary"
                loading={creating}
                onClick={() => void handleSubmitCreate("request")}
              >
                <FiSend className="size-3.5" />
                {t("transfers.submitRequest")}
              </AppButton>
              {canApprove && (
                <AppButton
                  loading={creating}
                  onClick={() => void handleSubmitCreate("dispatch")}
                >
                  <FiTruck className="size-3.5" />
                  {t("transfers.createAndDispatch")}
                </AppButton>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Transfer Detail Modal */}
      <Modal
        open={!!detailTransfer}
        onClose={() => setDetailTransfer(null)}
        title={
          detailTransfer
            ? `${t("transfers.detailsTitle")} — ${detailTransfer.transferNumber}`
            : ""
        }
        size="lg"
      >
        {detailTransfer && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/20 p-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <StatusBadge value={detailTransfer.status} />
                  {detailTransfer.referenceCode && (
                    <span className="font-mono text-muted-foreground">
                      #{detailTransfer.referenceCode}
                    </span>
                  )}
                </div>
                <div className="text-sm font-bold">
                  {detailTransfer.sourceBranchId?.name || "—"} →{" "}
                  {detailTransfer.destinationBranchId?.name || "—"}
                </div>
              </div>
              <AppButton
                size="sm"
                variant="outline"
                onClick={() => handlePrintTransfer(detailTransfer)}
              >
                <FiPrinter className="size-3.5" />
                {t("transfers.printDocument")}
              </AppButton>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl border p-3 sm:grid-cols-3">
              <div>
                <span className="text-muted-foreground">
                  {t("transfers.createdBy")}:
                </span>
                <p className="font-semibold">
                  {detailTransfer.requestedBy?.fullName || "—"}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {formatDateTime(detailTransfer.createdAt, locale)}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">
                  {t("transfers.dispatchedBy")}:
                </span>
                <p className="font-semibold">
                  {detailTransfer.dispatchedBy?.fullName || "—"}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {detailTransfer.dispatchedAt
                    ? formatDateTime(detailTransfer.dispatchedAt, locale)
                    : "—"}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">
                  {t("transfers.receivedBy")}:
                </span>
                <p className="font-semibold">
                  {detailTransfer.receivedBy?.fullName ||
                    detailTransfer.completedBy?.fullName ||
                    "—"}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {detailTransfer.receivedAt || detailTransfer.completedAt
                    ? formatDateTime(
                        detailTransfer.receivedAt || detailTransfer.completedAt,
                        locale,
                      )
                    : "—"}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="font-bold text-foreground">
                {t("transfers.items")} ({detailTransfer.items?.length ?? 0})
              </h4>
              {detailLoading ? (
                <p className="text-muted-foreground">{t("app.loading")}</p>
              ) : (
                <div className="space-y-2">
                  {(detailTransfer.items ?? []).map((it) => {
                    const dispatched = it.dispatchedQuantity ?? it.quantity;
                    const received = it.receivedQuantity ?? 0;
                    const disc = it.discrepancyQuantity ?? 0;
                    const remaining = Math.max(0, dispatched - received - disc);
                    return (
                      <div
                        key={String(it._id || it.medicineId)}
                        className="rounded-xl border p-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 font-semibold">
                            <FiPackage className="size-3.5 text-primary" />
                            {it.medicineNameSnapshot}
                          </span>
                          <div className="flex flex-wrap gap-2 text-[11px]">
                            <span>
                              {t("transfers.requestedQty")}:{" "}
                              <strong className="num">{it.quantity}</strong>
                            </span>
                            <span>
                              {t("transfers.dispatchedQty")}:{" "}
                              <strong className="num">{dispatched}</strong>
                            </span>
                            <span className="text-emerald-700 dark:text-emerald-400">
                              {t("transfers.receivedQty")}:{" "}
                              <strong className="num">{received}</strong>
                            </span>
                            {remaining > 0 && (
                              <span className="text-amber-700 dark:text-amber-400">
                                {t("transfers.remainingQty")}:{" "}
                                <strong className="num">{remaining}</strong>
                              </span>
                            )}
                          </div>
                        </div>
                        {(it.batchAllocations ?? []).length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {it.batchAllocations!.map((b, i) => (
                              <span
                                key={`${b.batchId || i}`}
                                className="rounded-lg bg-muted px-2 py-0.5 font-mono text-[10px]"
                              >
                                {b.batchNumber || "—"} · ×{b.quantity} ·{" "}
                                {formatDate(b.expiryDate, locale)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {(detailTransfer.discrepancies ?? []).length > 0 && (
              <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
                <h4 className="flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300">
                  <FiAlertTriangle className="size-4" />
                  {t("transfers.discrepanciesTitle")}
                </h4>
                {detailTransfer.discrepancies!.map((d) => (
                  <div
                    key={d._id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-2.5"
                  >
                    <div>
                      <div className="font-semibold">
                        {d.medicineNameSnapshot} — {t("transfers.missing")}:{" "}
                        {d.missingQuantity}, {t("transfers.damaged")}:{" "}
                        {d.damagedQuantity}
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {d.reason}
                      </p>
                      {d.status === "resolved" && (
                        <p className="mt-0.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                          {t("transfers.resolvedLabel")}: {d.resolutionType} —{" "}
                          {d.resolutionNotes}
                        </p>
                      )}
                    </div>
                    {d.status === "open" && canApprove ? (
                      <AppButton
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setResolveTarget({
                            transferId: detailTransfer._id,
                            discrepancy: d,
                          });
                          setResolutionType("write_off");
                          setResolutionNotes("");
                        }}
                      >
                        {t("transfers.resolveDiscrepancy")}
                      </AppButton>
                    ) : (
                      <StatusBadge value={d.status} />
                    )}
                  </div>
                ))}
              </div>
            )}

            {(detailTransfer.reason ||
              detailTransfer.notes ||
              detailTransfer.rejectReason ||
              detailTransfer.cancelReason) && (
              <div className="rounded-xl border bg-muted/20 p-3 space-y-1">
                {detailTransfer.reason && (
                  <p>
                    <strong>{t("app.reason")}:</strong> {detailTransfer.reason}
                  </p>
                )}
                {detailTransfer.notes && (
                  <p>
                    <strong>{t("app.notes")}:</strong> {detailTransfer.notes}
                  </p>
                )}
                {detailTransfer.rejectReason && (
                  <p className="text-destructive">
                    <strong>{t("transfers.rejectReason")}:</strong>{" "}
                    {detailTransfer.rejectReason}
                  </p>
                )}
                {detailTransfer.cancelReason && (
                  <p className="text-destructive">
                    <strong>{t("transfers.cancelReason")}:</strong>{" "}
                    {detailTransfer.cancelReason}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 border-t pt-3">
              {canApprove &&
                (detailTransfer.status === "draft" ||
                  detailTransfer.status === "requested" ||
                  detailTransfer.status === "approved") && (
                  <AppButton
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setReasonAction({
                        mode: "reject",
                        transfer: detailTransfer,
                      });
                      setActionReason("");
                    }}
                  >
                    <FiXCircle className="size-3.5" />
                    {t("transfers.reject")}
                  </AppButton>
                )}
              {(detailTransfer.status === "draft" ||
                detailTransfer.status === "requested" ||
                detailTransfer.status === "approved" ||
                (isOwner && detailTransfer.status === "in_transit")) && (
                <AppButton
                  size="sm"
                  variant="destructive"
                  onClick={() => {
                    setReasonAction({
                      mode: "cancel",
                      transfer: detailTransfer,
                    });
                    setActionReason("");
                  }}
                >
                  <FiX className="size-3.5" />
                  {t("transfers.cancelTransfer")}
                </AppButton>
              )}
              {(detailTransfer.status === "in_transit" ||
                detailTransfer.status === "partially_received") && (
                <AppButton
                  size="sm"
                  onClick={() => openReceiveModal(detailTransfer)}
                >
                  <FiCheckCircle className="size-3.5" />
                  {t("transfers.receive")}
                </AppButton>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Partial / Full Receive Modal */}
      <Modal
        open={!!receiveTarget}
        onClose={() => setReceiveTarget(null)}
        title={
          receiveTarget
            ? `${t("transfers.receiveTitle")} — ${receiveTarget.transferNumber}`
            : ""
        }
        size="lg"
      >
        {receiveTarget && (
          <div className="space-y-3.5 text-xs">
            <p className="text-muted-foreground">
              {t("transfers.receiveHint")}
            </p>
            <div className="space-y-2.5">
              {receiveLines.map((line, idx) => {
                const dmg = Math.max(0, Number(line.damagedQuantity) || 0);
                const miss = Math.max(0, Number(line.missingQuantity) || 0);
                const needsDiscReason = dmg + miss > 0;
                return (
                  <div
                    key={line.medicineId}
                    className="space-y-2 rounded-xl border bg-muted/20 p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold">{line.medicineName}</span>
                      <span className="num text-muted-foreground">
                        {t("transfers.remainingQty")}: {line.remainingOpen}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="mb-0.5 block text-[11px] text-muted-foreground">
                          {t("transfers.receivedQty")}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={line.remainingOpen}
                          value={line.receivedQuantity}
                          onChange={(e) =>
                            setReceiveLines((prev) =>
                              prev.map((x, i) =>
                                i === idx
                                  ? { ...x, receivedQuantity: e.target.value }
                                  : x,
                              ),
                            )
                          }
                          className="num h-8 w-full rounded-lg border border-input bg-background px-2"
                        />
                      </div>
                      <div>
                        <label className="mb-0.5 block text-[11px] text-muted-foreground">
                          {t("transfers.damaged")}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={line.remainingOpen}
                          value={line.damagedQuantity}
                          onChange={(e) =>
                            setReceiveLines((prev) =>
                              prev.map((x, i) =>
                                i === idx
                                  ? { ...x, damagedQuantity: e.target.value }
                                  : x,
                              ),
                            )
                          }
                          className="num h-8 w-full rounded-lg border border-input bg-background px-2"
                        />
                      </div>
                      <div>
                        <label className="mb-0.5 block text-[11px] text-muted-foreground">
                          {t("transfers.missing")}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={line.remainingOpen}
                          value={line.missingQuantity}
                          onChange={(e) =>
                            setReceiveLines((prev) =>
                              prev.map((x, i) =>
                                i === idx
                                  ? { ...x, missingQuantity: e.target.value }
                                  : x,
                              ),
                            )
                          }
                          className="num h-8 w-full rounded-lg border border-input bg-background px-2"
                        />
                      </div>
                    </div>
                    {needsDiscReason && (
                      <input
                        type="text"
                        value={line.discrepancyReason}
                        onChange={(e) =>
                          setReceiveLines((prev) =>
                            prev.map((x, i) =>
                              i === idx
                                ? { ...x, discrepancyReason: e.target.value }
                                : x,
                            ),
                          )
                        }
                        placeholder={t("transfers.discrepancyReasonPlaceholder")}
                        className="h-8 w-full rounded-lg border border-amber-500/50 bg-background px-2.5"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <div>
              <label className="mb-1 block text-muted-foreground">
                {t("app.notes")} ({t("app.optional")})
              </label>
              <textarea
                rows={2}
                value={receiveNotes}
                onChange={(e) => setReceiveNotes(e.target.value)}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2">
              <AppButton
                variant="outline"
                onClick={() => setReceiveTarget(null)}
              >
                {t("app.cancel")}
              </AppButton>
              <AppButton loading={receiving} onClick={handleConfirmReceive}>
                <FiCheckCircle className="size-3.5" />
                {t("transfers.confirmReceive")}
              </AppButton>
            </div>
          </div>
        )}
      </Modal>

      {/* Reject / Cancel Reason Modal */}
      <Modal
        open={!!reasonAction}
        onClose={() => setReasonAction(null)}
        title={
          reasonAction?.mode === "reject"
            ? t("transfers.reject")
            : t("transfers.cancelTransfer")
        }
        size="sm"
      >
        <div className="space-y-3">
          <textarea
            rows={3}
            value={actionReason}
            onChange={(e) => setActionReason(e.target.value)}
            placeholder={t("transfers.reasonPlaceholder")}
            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <AppButton
              variant="outline"
              onClick={() => setReasonAction(null)}
            >
              {t("app.cancel")}
            </AppButton>
            <AppButton
              variant="destructive"
              disabled={actionReason.trim().length < 3}
              loading={acting}
              onClick={handleConfirmReasonAction}
            >
              {t("app.confirm")}
            </AppButton>
          </div>
        </div>
      </Modal>

      {/* Resolve Discrepancy Modal */}
      <Modal
        open={!!resolveTarget}
        onClose={() => setResolveTarget(null)}
        title={t("transfers.resolveDiscrepancy")}
        size="sm"
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block text-muted-foreground">
              {t("transfers.resolutionType")}
            </label>
            <select
              value={resolutionType}
              onChange={(e) =>
                setResolutionType(
                  e.target.value as TransferDiscrepancyResolution,
                )
              }
              className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm"
            >
              <option value="write_off">{t("transfers.resWriteOff")}</option>
              <option value="return_to_source">
                {t("transfers.resReturnToSource")}
              </option>
              <option value="found_received">
                {t("transfers.resFoundReceived")}
              </option>
              <option value="accepted_loss">
                {t("transfers.resAcceptedLoss")}
              </option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-muted-foreground">
              {t("transfers.resolutionNotes")} *
            </label>
            <textarea
              rows={3}
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <AppButton
              variant="outline"
              onClick={() => setResolveTarget(null)}
            >
              {t("app.cancel")}
            </AppButton>
            <AppButton
              disabled={resolutionNotes.trim().length < 3}
              loading={resolving}
              onClick={handleConfirmResolveDiscrepancy}
            >
              {t("app.confirm")}
            </AppButton>
          </div>
        </div>
      </Modal>
    </div>
  );
}
