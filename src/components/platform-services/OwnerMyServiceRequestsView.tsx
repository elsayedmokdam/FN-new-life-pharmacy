"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  FiAlertCircle,
  FiBriefcase,
  FiEye,
  FiPaperclip,
  FiSend,
  FiXCircle,
} from "react-icons/fi";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import SearchInput from "@/components/shared/search-input/SearchInput";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import Modal from "@/components/shared/modal/Modal";
import AppButton from "@/components/shared/app-button/AppButton";
import Money from "@/components/shared/money/Money";
import { useT } from "@/i18n/LocaleProvider";
import { formatDate, formatDateTime } from "@/lib/format";
import { notify } from "@/services/utils/helpers/alerts";
import {
  cancelOwnerServiceRequestAction,
  getOwnerServiceRequestByIdAction,
  getOwnerServiceRequestsAction,
  submitOwnerServiceAdditionalInfoAction,
} from "@/services/actions/platformServices.action";
import type { Paginated } from "@/services/types/api_interface";
import type { OwnerServiceRequest } from "@/services/types/platformService_interface";
import { getLocalizedServiceText } from "./serviceDisplay.util";

export default function OwnerMyServiceRequestsView() {
  const { t, locale } = useT();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [requests, setRequests] = useState<Paginated<OwnerServiceRequest>>({
    count: 0,
    data: [],
    meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
  });

  const [detail, setDetail] = useState<OwnerServiceRequest | null>(null);
  const [cancelModal, setCancelModal] = useState<OwnerServiceRequest | null>(
    null,
  );
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);

  const [infoMessage, setInfoMessage] = useState("");
  const [infoFiles, setInfoFiles] = useState<File[]>([]);
  const [sendingInfo, setSendingInfo] = useState(false);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getOwnerServiceRequestsAction({
        page,
        limit: 20,
        status: statusFilter || undefined,
        search: search.trim() || undefined,
      });
      if (res.ok && res.data?.data) {
        setRequests(res.data.data);
      }
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      if (!cancelled) void loadRequests();
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [loadRequests]);

  const openDetail = async (req: OwnerServiceRequest) => {
    setDetail(req);
    setInfoMessage("");
    setInfoFiles([]);
    const res = await getOwnerServiceRequestByIdAction(req._id);
    if (res.ok && res.data?.data) {
      setDetail(res.data.data);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelModal || cancelReason.trim().length < 3 || cancelling) return;
    setCancelling(true);
    try {
      const res = await cancelOwnerServiceRequestAction(
        cancelModal._id,
        cancelReason.trim(),
      );
      if (!res.ok) {
        notify.apiError(res.error);
        return;
      }
      notify.success(t("services.cancelledSuccess"));
      if (detail?._id === cancelModal._id && res.data?.data) {
        setDetail(res.data.data);
      }
      setCancelModal(null);
      setCancelReason("");
      await loadRequests();
    } finally {
      setCancelling(false);
    }
  };

  const handleSubmitAdditionalInfo = async () => {
    if (!detail || infoMessage.trim().length < 2 || sendingInfo) return;
    setSendingInfo(true);
    try {
      const fd = new FormData();
      fd.append("message", infoMessage.trim());
      for (const f of infoFiles.slice(0, 5)) {
        fd.append("attachments", f);
      }
      const res = await submitOwnerServiceAdditionalInfoAction(detail._id, fd);
      if (!res.ok) {
        notify.apiError(res.error);
        return;
      }
      notify.success(t("services.infoSubmittedSuccess"));
      if (res.data?.data) setDetail(res.data.data);
      setInfoMessage("");
      setInfoFiles([]);
      await loadRequests();
    } finally {
      setSendingInfo(false);
    }
  };

  const columns: Column<OwnerServiceRequest>[] = [
    {
      key: "ref",
      header: t("services.requestNumber"),
      cell: (r) => (
        <span className="font-mono text-xs font-bold">{r.requestNumber}</span>
      ),
    },
    {
      key: "services",
      header: t("services.requestedServices"),
      cell: (r) => (
        <div className="max-w-[260px] space-y-0.5 text-xs">
          {(r.items ?? []).slice(0, 2).map((it, idx) => (
            <div key={it._id || idx} className="truncate font-semibold">
              {getLocalizedServiceText(it.serviceSnapshot, locale).name}
              {it.quantity > 1 ? ` ×${it.quantity}` : ""}
            </div>
          ))}
          {(r.items?.length ?? 0) > 2 && (
            <span className="text-[10px] text-muted-foreground">
              +{(r.items?.length ?? 0) - 2}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: t("app.status"),
      cell: (r) => (
        <div className="flex items-center gap-1.5">
          <StatusBadge value={r.status} />
          {r.needsOwnerInfo && (
            <span
              title={t("services.infoRequestedBadge")}
              className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300"
            >
              <FiAlertCircle className="size-3" />
              {t("services.infoRequestedBadge")}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "quote",
      header: t("services.quotedPrice"),
      cell: (r) =>
        r.quotedPriceMinor != null ? (
          <Money minor={r.quotedPriceMinor} className="text-xs font-semibold" />
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: "expected",
      header: t("services.expectedCompletionDate"),
      cell: (r) => (
        <span className="text-xs text-muted-foreground">
          {r.expectedCompletionDate
            ? formatDate(r.expectedCompletionDate, locale)
            : "—"}
        </span>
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
            variant="outline"
            onClick={() => void openDetail(r)}
          >
            <FiEye className="size-3.5" />
            {t("services.detailsBtn")}
          </AppButton>
          {r.canCancel && (
            <AppButton
              size="sm"
              variant="ghost"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => {
                setCancelModal(r);
                setCancelReason("");
              }}
            >
              <FiXCircle className="size-3.5" />
            </AppButton>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-3.5 p-3 lg:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={(v) => {
              setPage(1);
              setSearch(v);
            }}
            placeholder={t("services.searchRequestsPlaceholder")}
          />
          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="h-9 rounded-xl border border-input bg-background px-3 text-xs"
          >
            <option value="">{t("transfers.tabAll")}</option>
            <option value="new_request">{t("status.new_request")}</option>
            <option value="under_review">{t("status.under_review")}</option>
            <option value="contacted">{t("status.contacted")}</option>
            <option value="quotation_sent">{t("status.quotation_sent")}</option>
            <option value="approved">{t("status.approved")}</option>
            <option value="in_progress">{t("status.in_progress")}</option>
            <option value="completed">{t("status.completed")}</option>
            <option value="rejected">{t("status.rejected")}</option>
            <option value="cancelled">{t("status.cancelled")}</option>
          </select>
        </div>

        <Link
          href="/owner/services"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <FiBriefcase className="size-3.5" />
          <span>{t("services.browseServicesBtn")}</span>
        </Link>
      </div>

      <DataTable
        columns={columns}
        rows={requests.data}
        rowKey={(r) => r._id}
        loading={loading}
        storageKey="owner-service-requests"
      />
      <TablePagination meta={requests.meta} onPage={setPage} />

      {/* Owner Request Detail Modal (strictly owner-safe — ZERO internal notes) */}
      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={
          detail
            ? `${t("services.requestDetails")} — ${detail.requestNumber}`
            : ""
        }
        size="lg"
      >
        {detail && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/20 p-3">
              <div className="flex items-center gap-2">
                <StatusBadge value={detail.status} />
                <span className="text-muted-foreground">
                  {formatDateTime(detail.createdAt, locale)}
                </span>
              </div>
              {detail.expectedCompletionDate && (
                <span>
                  <strong>{t("services.expectedCompletionDate")}:</strong>{" "}
                  {formatDate(detail.expectedCompletionDate, locale)}
                </span>
              )}
            </div>

            {/* Shared Quotation Card */}
            {detail.quotationSharedAt && (
              <div className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-3 space-y-1">
                <div className="font-bold text-violet-800 dark:text-violet-300">
                  {t("services.sharedQuotationTitle")}
                </div>
                <div className="flex flex-wrap gap-4">
                  {detail.quotedPriceMinor != null && (
                    <div>
                      <span className="text-muted-foreground">
                        {t("services.quotedPrice")}:{" "}
                      </span>
                      <Money
                        minor={detail.quotedPriceMinor}
                        className="font-bold"
                      />
                    </div>
                  )}
                  {detail.finalAgreedPriceMinor != null && (
                    <div>
                      <span className="text-muted-foreground">
                        {t("services.finalAgreedPrice")}:{" "}
                      </span>
                      <Money
                        minor={detail.finalAgreedPriceMinor}
                        className="font-bold text-emerald-700"
                      />
                    </div>
                  )}
                </div>
                {detail.quotationNotes && (
                  <p className="text-muted-foreground">{detail.quotationNotes}</p>
                )}
              </div>
            )}

            {/* Requested Services Snapshot */}
            <div className="space-y-1.5 rounded-xl border p-3">
              <div className="font-bold">{t("services.requestedServices")}</div>
              {detail.items.map((it, idx) => (
                <div
                  key={it._id || idx}
                  className="flex items-center justify-between border-b border-border/50 py-1 last:border-0"
                >
                  <span className="font-semibold">
                    {getLocalizedServiceText(it.serviceSnapshot, locale).name}
                  </span>
                  <span className="num font-bold">×{it.quantity}</span>
                </div>
              ))}
              {detail.additionalDetails && (
                <p className="mt-2 rounded-lg bg-muted/40 p-2 text-[11px]">
                  {detail.additionalDetails}
                </p>
              )}
              {(detail.attachmentFileIds ?? []).length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {detail.attachmentFileIds.map((fid, i) => (
                    <a
                      key={fid}
                      href={`/api/files/${fid}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border bg-background px-2 py-1 text-[11px] hover:bg-muted"
                    >
                      <FiPaperclip className="size-3" />
                      {t("services.attachment")} #{i + 1}
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* Additional Info Requested / Owner Reply Box */}
            {!["completed", "rejected", "cancelled"].includes(detail.status) && (
              <div
                className={`space-y-2 rounded-xl border p-3 ${
                  detail.needsOwnerInfo
                    ? "border-amber-500/40 bg-amber-500/10"
                    : "bg-muted/20"
                }`}
              >
                {detail.needsOwnerInfo && (
                  <div className="flex items-start gap-2 text-amber-800 dark:text-amber-300">
                    <FiAlertCircle className="mt-0.5 size-4 shrink-0" />
                    <div>
                      <p className="font-bold">{t("services.infoRequestedTitle")}</p>
                      <p>{detail.infoRequestMessage}</p>
                    </div>
                  </div>
                )}
                <textarea
                  rows={2}
                  value={infoMessage}
                  onChange={(e) => setInfoMessage(e.target.value)}
                  placeholder={t("services.submitAdditionalInfoPlaceholder")}
                  className="w-full rounded-xl border border-input bg-background px-3 py-1.5 text-xs"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(e) =>
                      setInfoFiles(Array.from(e.target.files ?? []).slice(0, 5))
                    }
                    className="text-[11px]"
                  />
                  <AppButton
                    size="sm"
                    disabled={infoMessage.trim().length < 2}
                    loading={sendingInfo}
                    onClick={handleSubmitAdditionalInfo}
                  >
                    <FiSend className="size-3.5" />
                    {t("services.sendInfoBtn")}
                  </AppButton>
                </div>
              </div>
            )}

            {/* Owner-Visible Status History */}
            {(detail.activities ?? []).length > 0 && (
              <div className="space-y-1.5 rounded-xl border p-3">
                <div className="font-bold">{t("services.statusUpdatesTitle")}</div>
                {detail.activities.map((a, idx) => (
                  <div
                    key={a._id || idx}
                    className="flex items-start justify-between gap-2 border-b border-border/50 py-1.5 last:border-0"
                  >
                    <div>
                      <span className="font-semibold">
                        {a.actorName || t("services.platformTeam")}
                      </span>
                      {a.message && (
                        <p className="text-muted-foreground">{a.message}</p>
                      )}
                    </div>
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      {formatDateTime(a.createdAt, locale)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {detail.canCancel && (
              <div className="flex justify-end border-t pt-2">
                <AppButton
                  size="sm"
                  variant="destructive"
                  onClick={() => {
                    setCancelModal(detail);
                    setCancelReason("");
                  }}
                >
                  <FiXCircle className="size-3.5" />
                  {t("services.cancelRequestBtn")}
                </AppButton>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Cancel Request Modal */}
      <Modal
        open={!!cancelModal}
        onClose={() => setCancelModal(null)}
        title={t("services.cancelRequestBtn")}
        size="sm"
      >
        <div className="space-y-3">
          <textarea
            rows={3}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder={t("transfers.reasonPlaceholder")}
            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <AppButton variant="outline" onClick={() => setCancelModal(null)}>
              {t("app.cancel")}
            </AppButton>
            <AppButton
              variant="destructive"
              disabled={cancelReason.trim().length < 3}
              loading={cancelling}
              onClick={handleConfirmCancel}
            >
              {t("app.confirm")}
            </AppButton>
          </div>
        </div>
      </Modal>
    </div>
  );
}
