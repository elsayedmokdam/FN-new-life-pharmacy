"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FiEye,
  FiLink,
  FiLock,
  FiPaperclip,
  FiPhone,
  FiSave,
  FiSend,
} from "react-icons/fi";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import SearchInput from "@/components/shared/search-input/SearchInput";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import Modal from "@/components/shared/modal/Modal";
import AppButton from "@/components/shared/app-button/AppButton";
import SegmentedTabs from "@/components/shared/segmented-tabs/SegmentedTabs";
import Money from "@/components/shared/money/Money";
import { useT } from "@/i18n/LocaleProvider";
import { formatDate, formatDateTime } from "@/lib/format";
import { minorToInput, parseMinor } from "@/lib/money";
import { notify } from "@/services/utils/helpers/alerts";
import {
  adminAddInternalNoteAction,
  adminGetServiceRequestByIdAction,
  adminGetServiceRequestsAction,
  adminLinkPublicLeadAction,
  adminListSuperAdminsAction,
  adminUpdateServiceRequestAction,
} from "@/services/actions/platformServices.action";
import { getOwnersAction } from "@/services/actions/owners.action";
import type { Paginated } from "@/services/types/api_interface";
import type {
  AdminServiceRequest,
  AdminServiceRequestsSummary,
  ServiceRequestStatus,
} from "@/services/types/platformService_interface";
import { getLocalizedServiceText } from "../platform-services/serviceDisplay.util";

const ALL_STATUSES: ServiceRequestStatus[] = [
  "new_request",
  "under_review",
  "contacted",
  "quotation_sent",
  "approved",
  "in_progress",
  "on_hold",
  "completed",
  "rejected",
  "cancelled",
];

export default function AdminServiceRequestsView() {
  const { t, locale } = useT();
  const [tab, setTab] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [requests, setRequests] = useState<Paginated<AdminServiceRequest>>({
    count: 0,
    data: [],
    meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
  });
  const [summary, setSummary] = useState<AdminServiceRequestsSummary | null>(
    null,
  );
  const [admins, setAdmins] = useState<
    Array<{ _id: string; fullName: string; email: string }>
  >([]);
  const [owners, setOwners] = useState<
    Array<{ _id: string; fullName: string; email: string }>
  >([]);

  const [detail, setDetail] = useState<AdminServiceRequest | null>(null);
  const [statusVal, setStatusVal] = useState<ServiceRequestStatus>("new_request");
  const [assignedAdminId, setAssignedAdminId] = useState("");
  const [quotedMajor, setQuotedMajor] = useState("");
  const [quotationNotes, setQuotationNotes] = useState("");
  const [shareQuotation, setShareQuotation] = useState(false);
  const [finalAgreedMajor, setFinalAgreedMajor] = useState("");
  const [expectedDate, setExpectedDate] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [commOutcome, setCommOutcome] = useState("");
  const [ownerMsg, setOwnerMsg] = useState("");
  const [reqMoreInfo, setReqMoreInfo] = useState(false);
  const [infoReqMsg, setInfoReqMsg] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [saving, setSaving] = useState(false);

  const [internalNote, setInternalNote] = useState("");
  const [addingNote, setAddingNote] = useState(false);

  const [linkOwnerId, setLinkOwnerId] = useState("");
  const [linking, setLinking] = useState(false);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminGetServiceRequestsAction({
        page,
        limit: 20,
        search: search.trim() || undefined,
        status:
          tab !== "all" && tab !== "public_leads" ? tab : undefined,
        source: tab === "public_leads" ? "public_lead" : undefined,
      });
      if (res.ok && res.data?.data) {
        setRequests(res.data.data);
        setSummary(res.data.data.summary ?? null);
      }
    } finally {
      setLoading(false);
    }
  }, [page, search, tab]);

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

  useEffect(() => {
    void adminListSuperAdminsAction().then((r) => {
      if (r.ok && r.data?.data) setAdmins(r.data.data);
    });
    void getOwnersAction({ page: 1, limit: 100 }).then((r) => {
      if (r.ok && r.data?.data?.data) {
        setOwners(
          r.data.data.data.map((o) => ({
            _id: o._id,
            fullName: o.fullName,
            email: o.email,
          })),
        );
      }
    });
  }, []);

  const populateDetailForm = (req: AdminServiceRequest) => {
    setDetail(req);
    setStatusVal(req.status);
    setAssignedAdminId(req.assignedAdminId?._id || "");
    setQuotedMajor(
      req.quotedPriceMinor != null ? minorToInput(req.quotedPriceMinor) : "",
    );
    setQuotationNotes(req.quotationNotes || "");
    setShareQuotation(false);
    setFinalAgreedMajor(
      req.finalAgreedPriceMinor != null
        ? minorToInput(req.finalAgreedPriceMinor)
        : "",
    );
    setExpectedDate(
      req.expectedCompletionDate
        ? req.expectedCompletionDate.slice(0, 10)
        : "",
    );
    setFollowUpDate(req.followUpDate ? req.followUpDate.slice(0, 10) : "");
    setCommOutcome(req.communicationOutcome || "");
    setOwnerMsg("");
    setReqMoreInfo(false);
    setInfoReqMsg("");
    setRejectReason(req.rejectionReason || "");
    setCancelReason(req.cancellationReason || "");
    setInternalNote("");
    setLinkOwnerId("");
  };

  const openDetail = async (req: AdminServiceRequest) => {
    populateDetailForm(req);
    const res = await adminGetServiceRequestByIdAction(req._id);
    if (res.ok && res.data?.data) {
      populateDetailForm(res.data.data);
    }
  };

  const handleSaveUpdate = async () => {
    if (!detail || saving) return;
    setSaving(true);
    try {
      const res = await adminUpdateServiceRequestAction(detail._id, {
        status: statusVal,
        assignedAdminId: assignedAdminId || null,
        quotedPriceMinor: quotedMajor.trim() ? parseMinor(quotedMajor) : null,
        quotationNotes: quotationNotes.trim(),
        shareQuotation,
        finalAgreedPriceMinor: finalAgreedMajor.trim()
          ? parseMinor(finalAgreedMajor)
          : null,
        expectedCompletionDate: expectedDate || null,
        followUpDate: followUpDate || null,
        communicationOutcome: commOutcome.trim(),
        ownerVisibleMessage: ownerMsg.trim() || undefined,
        requestAdditionalInfo: reqMoreInfo,
        infoRequestMessage: infoReqMsg.trim() || undefined,
        rejectionReason: rejectReason.trim() || undefined,
        cancellationReason: cancelReason.trim() || undefined,
      });
      if (!res.ok) {
        notify.apiError(res.error);
        return;
      }
      notify.success(t("app.savedSuccess"));
      if (res.data?.data) populateDetailForm(res.data.data);
      await loadRequests();
    } finally {
      setSaving(false);
    }
  };

  const handleAddInternalNote = async () => {
    if (!detail || internalNote.trim().length < 2 || addingNote) return;
    setAddingNote(true);
    try {
      const res = await adminAddInternalNoteAction(
        detail._id,
        internalNote.trim(),
      );
      if (!res.ok) {
        notify.apiError(res.error);
        return;
      }
      notify.success(t("services.internalNoteSaved"));
      if (res.data?.data) populateDetailForm(res.data.data);
      setInternalNote("");
    } finally {
      setAddingNote(false);
    }
  };

  const handleLinkLead = async () => {
    if (!detail || !linkOwnerId || linking) return;
    setLinking(true);
    try {
      const res = await adminLinkPublicLeadAction(detail._id, {
        ownerId: linkOwnerId,
      });
      if (!res.ok) {
        notify.apiError(res.error);
        return;
      }
      notify.success(t("services.leadLinkedSuccess"));
      if (res.data?.data) populateDetailForm(res.data.data);
      await loadRequests();
    } finally {
      setLinking(false);
    }
  };

  const columns: Column<AdminServiceRequest>[] = [
    {
      key: "ref",
      header: t("services.requestNumber"),
      cell: (r) => (
        <div>
          <span className="font-mono text-xs font-bold">{r.requestNumber}</span>
          <div className="mt-0.5">
            <StatusBadge
              value={r.source}
              label={
                r.source === "public_lead"
                  ? t("services.sourcePublicLead")
                  : t("services.sourceOwner")
              }
            />
          </div>
        </div>
      ),
    },
    {
      key: "services",
      header: t("services.requestedServices"),
      cell: (r) => (
        <div className="max-w-[220px] space-y-0.5 text-xs">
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
      key: "pharmacy",
      header: t("services.ownerAndPharmacy"),
      cell: (r) => {
        const name =
          r.source === "public_lead" && !r.ownerId
            ? r.leadContactName
            : r.ownerNameSnapshot || r.leadContactName;
        const pharmacy =
          r.source === "public_lead" && !r.ownerId
            ? r.leadPharmacyName
            : r.pharmacyNameSnapshot || r.leadPharmacyName;
        const phone = r.ownerPhoneSnapshot || r.leadPhone || r.alternativePhone;
        return (
          <div className="text-xs">
            <div className="font-semibold">{pharmacy || "—"}</div>
            <div className="text-[11px] text-muted-foreground">
              {name || "—"} {phone ? `· ${phone}` : ""}
            </div>
          </div>
        );
      },
    },
    {
      key: "status",
      header: t("app.status"),
      cell: (r) => <StatusBadge value={r.status} />,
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
        <AppButton
          size="sm"
          variant="outline"
          onClick={() => void openDetail(r)}
        >
          <FiEye className="size-3.5" />
          {t("services.manageRequest")}
        </AppButton>
      ),
    },
  ];

  return (
    <div className="space-y-3.5 p-3 lg:p-4">
      {summary && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-6 text-xs">
          <div className="rounded-xl border bg-card p-2.5">
            <div className="text-muted-foreground">{t("services.statTotal")}</div>
            <div className="num mt-0.5 text-lg font-bold">{summary.total}</div>
          </div>
          <div className="rounded-xl border bg-sky-500/10 p-2.5 text-sky-800 dark:text-sky-300">
            <div>{t("status.new_request")}</div>
            <div className="num mt-0.5 text-lg font-bold">
              {summary.byStatus?.new_request ?? 0}
            </div>
          </div>
          <div className="rounded-xl border bg-violet-500/10 p-2.5 text-violet-800 dark:text-violet-300">
            <div>{t("status.quotation_sent")}</div>
            <div className="num mt-0.5 text-lg font-bold">
              {summary.byStatus?.quotation_sent ?? 0}
            </div>
          </div>
          <div className="rounded-xl border bg-teal-500/10 p-2.5 text-teal-800 dark:text-teal-300">
            <div>{t("status.in_progress")}</div>
            <div className="num mt-0.5 text-lg font-bold">
              {(summary.byStatus?.in_progress ?? 0) +
                (summary.byStatus?.approved ?? 0)}
            </div>
          </div>
          <div className="rounded-xl border bg-emerald-500/10 p-2.5 text-emerald-800 dark:text-emerald-300">
            <div>{t("status.completed")}</div>
            <div className="num mt-0.5 text-lg font-bold">
              {summary.byStatus?.completed ?? 0}
            </div>
          </div>
          <div className="rounded-xl border bg-amber-500/10 p-2.5 text-amber-800 dark:text-amber-300">
            <div>{t("services.sourcePublicLead")}</div>
            <div className="num mt-0.5 text-lg font-bold">
              {summary.publicLeads}
            </div>
          </div>
        </div>
      )}

      <SegmentedTabs
        value={tab}
        onChange={(v) => {
          setPage(1);
          setTab(v);
        }}
        options={[
          { value: "all", label: t("transfers.tabAll") },
          { value: "new_request", label: t("status.new_request") },
          { value: "contacted", label: t("status.contacted") },
          { value: "quotation_sent", label: t("status.quotation_sent") },
          { value: "in_progress", label: t("status.in_progress") },
          { value: "completed", label: t("status.completed") },
          { value: "rejected", label: t("status.rejected") },
          { value: "cancelled", label: t("status.cancelled") },
          { value: "public_leads", label: t("services.sourcePublicLead") },
        ]}
      />

      <DataTable
        columns={columns}
        rows={requests.data}
        rowKey={(r) => r._id}
        loading={loading}
        storageKey="admin-service-requests"
        toolbar={
          <SearchInput
            value={search}
            onChange={(v) => {
              setPage(1);
              setSearch(v);
            }}
            placeholder={t("services.searchRequestsPlaceholder")}
          />
        }
      />
      <TablePagination meta={requests.meta} onPage={setPage} />

      {/* Full Request Management Modal */}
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
            {/* Contact & Identity Summary */}
            <div className="grid grid-cols-1 gap-2 rounded-xl border bg-muted/20 p-3 sm:grid-cols-2">
              <div>
                <span className="text-muted-foreground">
                  {t("services.ownerAndPharmacy")}:
                </span>
                <p className="font-bold text-foreground">
                  {detail.pharmacyNameSnapshot || detail.leadPharmacyName || "—"}
                </p>
                <p>
                  {detail.ownerNameSnapshot || detail.leadContactName || "—"}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">
                  {t("services.contactDetails")}:
                </span>
                <p className="flex items-center gap-1 font-mono" dir="ltr">
                  <FiPhone className="size-3" />
                  {detail.ownerPhoneSnapshot || detail.leadPhone || "—"}
                  {detail.alternativePhone
                    ? ` / ${detail.alternativePhone}`
                    : ""}
                </p>
                <p dir="ltr" className="text-muted-foreground">
                  {detail.ownerEmailSnapshot || detail.leadEmail || "—"}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">
                  {t("services.branchAndLocation")}:
                </span>
                <p className="font-medium">
                  {detail.branchNameSnapshot
                    ? `${detail.branchNameSnapshot} — `
                    : ""}
                  {detail.address || detail.leadLocation || "—"}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">
                  {t("services.preferredContactTime")}:
                </span>
                <p className="font-medium">
                  {detail.preferredContactTime || "—"}
                </p>
              </div>
            </div>

            {/* Verify & Link Public Lead to Owner */}
            {detail.source === "public_lead" && !detail.ownerId && (
              <div className="flex flex-wrap items-end gap-2 rounded-xl border border-violet-500/30 bg-violet-500/5 p-3">
                <div className="min-w-[200px] flex-1">
                  <label className="mb-1 block font-semibold text-violet-800 dark:text-violet-300">
                    {t("services.linkLeadToOwnerLabel")}
                  </label>
                  <select
                    value={linkOwnerId}
                    onChange={(e) => setLinkOwnerId(e.target.value)}
                    className="h-8 w-full rounded-lg border border-input bg-background px-2 text-xs"
                  >
                    <option value="">{t("services.selectOwnerPlaceholder")}</option>
                    {owners.map((o) => (
                      <option key={o._id} value={o._id}>
                        {o.fullName} ({o.email})
                      </option>
                    ))}
                  </select>
                </div>
                <AppButton
                  size="sm"
                  disabled={!linkOwnerId}
                  loading={linking}
                  onClick={handleLinkLead}
                >
                  <FiLink className="size-3.5" />
                  {t("services.verifyAndLinkBtn")}
                </AppButton>
              </div>
            )}

            {/* Requested Services Snapshot */}
            <div className="space-y-1.5 rounded-xl border p-3">
              <div className="font-bold">{t("services.requestedServices")}</div>
              {(detail.items ?? []).map((it, idx) => (
                <div
                  key={it._id || idx}
                  className="flex items-center justify-between border-b border-border/50 py-1 last:border-0"
                >
                  <div>
                    <span className="font-semibold">
                      {getLocalizedServiceText(it.serviceSnapshot, locale).name}
                    </span>
                    {it.notes && (
                      <p className="text-[11px] text-muted-foreground">
                        {it.notes}
                      </p>
                    )}
                  </div>
                  <span className="num font-bold">×{it.quantity}</span>
                </div>
              ))}
              {detail.additionalDetails && (
                <div className="mt-2 rounded-lg bg-muted/40 p-2 text-[11px]">
                  <strong>{t("services.additionalDetails")}:</strong>{" "}
                  {detail.additionalDetails}
                </div>
              )}
              {(detail.attachmentFileIds ?? []).length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {detail.attachmentFileIds.map((fid, i) => (
                    <a
                      key={fid}
                      href={`/api/files/${fid}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border bg-background px-2 py-1 text-[11px] font-medium hover:bg-muted"
                    >
                      <FiPaperclip className="size-3" />
                      {t("services.attachment")} #{i + 1}
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* Workflow, Quotation & Follow-Up Controls */}
            <div className="space-y-3 rounded-xl border p-3">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-muted-foreground">
                    {t("app.status")}
                  </label>
                  <select
                    value={statusVal}
                    onChange={(e) =>
                      setStatusVal(e.target.value as ServiceRequestStatus)
                    }
                    className="h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs"
                  >
                    {ALL_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {t(`status.${st}`)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-muted-foreground">
                    {t("services.assignedAdmin")}
                  </label>
                  <select
                    value={assignedAdminId}
                    onChange={(e) => setAssignedAdminId(e.target.value)}
                    className="h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs"
                  >
                    <option value="">{t("services.unassigned")}</option>
                    {admins.map((a) => (
                      <option key={a._id} value={a._id}>
                        {a.fullName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-muted-foreground">
                    {t("services.expectedCompletionDate")}
                  </label>
                  <input
                    type="date"
                    value={expectedDate}
                    onChange={(e) => setExpectedDate(e.target.value)}
                    className="h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-muted-foreground">
                    {t("services.quotedPrice")} (EGP)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    dir="ltr"
                    value={quotedMajor}
                    onChange={(e) => setQuotedMajor(e.target.value)}
                    className="num h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-muted-foreground">
                    {t("services.finalAgreedPrice")} (EGP)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    dir="ltr"
                    value={finalAgreedMajor}
                    onChange={(e) => setFinalAgreedMajor(e.target.value)}
                    className="num h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-muted-foreground">
                    {t("services.followUpDate")}
                  </label>
                  <input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-muted-foreground">
                    {t("services.quotationNotesOwnerVisible")}
                  </label>
                  <textarea
                    rows={2}
                    value={quotationNotes}
                    onChange={(e) => setQuotationNotes(e.target.value)}
                    className="w-full rounded-xl border border-input bg-background px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-muted-foreground">
                    {t("services.communicationOutcome")}
                  </label>
                  <textarea
                    rows={2}
                    value={commOutcome}
                    onChange={(e) => setCommOutcome(e.target.value)}
                    className="w-full rounded-xl border border-input bg-background px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-muted-foreground">
                  {t("services.ownerVisibleUpdateMessage")}
                </label>
                <input
                  type="text"
                  value={ownerMsg}
                  onChange={(e) => setOwnerMsg(e.target.value)}
                  placeholder={t("services.ownerVisibleUpdatePlaceholder")}
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareQuotation}
                    onChange={(e) => setShareQuotation(e.target.checked)}
                    className="accent-main-color"
                  />
                  <span>{t("services.shareQuotationNow")}</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reqMoreInfo}
                    onChange={(e) => setReqMoreInfo(e.target.checked)}
                    className="accent-main-color"
                  />
                  <span>{t("services.requestAdditionalInfoToggle")}</span>
                </label>
              </div>

              {reqMoreInfo && (
                <input
                  type="text"
                  value={infoReqMsg}
                  onChange={(e) => setInfoReqMsg(e.target.value)}
                  placeholder={t("services.infoRequestPlaceholder")}
                  className="h-9 w-full rounded-xl border border-amber-500/50 bg-background px-3 text-xs"
                />
              )}

              {statusVal === "rejected" && (
                <input
                  type="text"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder={t("transfers.rejectReason")}
                  className="h-9 w-full rounded-xl border border-destructive/50 bg-background px-3 text-xs"
                />
              )}

              {statusVal === "cancelled" && (
                <input
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder={t("transfers.cancelReason")}
                  className="h-9 w-full rounded-xl border border-destructive/50 bg-background px-3 text-xs"
                />
              )}

              <div className="flex justify-end">
                <AppButton size="sm" loading={saving} onClick={handleSaveUpdate}>
                  <FiSave className="size-3.5" />
                  {t("app.save")}
                </AppButton>
              </div>
            </div>

            {/* Strictly Private Super Admin Internal Notes */}
            <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
              <div className="flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300">
                <FiLock className="size-3.5" />
                {t("services.internalNotesPrivateTitle")}
              </div>
              {(detail.internalNotes ?? []).map((n) => (
                <div key={n._id} className="rounded-lg border bg-card p-2">
                  <div className="flex justify-between text-[10px] text-muted-foreground">
                    <span className="font-semibold">{n.createdByName || "Admin"}</span>
                    <span>{formatDateTime(n.createdAt, locale)}</span>
                  </div>
                  <p className="mt-0.5">{n.note}</p>
                </div>
              ))}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={internalNote}
                  onChange={(e) => setInternalNote(e.target.value)}
                  placeholder={t("services.internalNotePlaceholder")}
                  className="h-8 flex-1 rounded-lg border border-input bg-background px-2.5 text-xs"
                />
                <AppButton
                  size="sm"
                  variant="outline"
                  disabled={internalNote.trim().length < 2}
                  loading={addingNote}
                  onClick={handleAddInternalNote}
                >
                  <FiSend className="size-3" />
                  {t("app.save")}
                </AppButton>
              </div>
            </div>

            {/* Full Activity History */}
            {(detail.activities ?? []).length > 0 && (
              <div className="space-y-1.5 rounded-xl border p-3">
                <div className="font-bold">{t("services.activityHistory")}</div>
                {detail.activities.map((a, idx) => (
                  <div
                    key={a._id || idx}
                    className="flex items-start justify-between gap-2 border-b border-border/50 py-1.5 last:border-0"
                  >
                    <div>
                      <span className="font-semibold">
                        {a.actorName || a.actorRole || "System"}
                      </span>
                      {a.isInternal && (
                        <span className="ms-1.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-800 dark:text-amber-300">
                          {t("services.internalBadge")}
                        </span>
                      )}
                      {a.message && (
                        <p className="text-muted-foreground">{a.message}</p>
                      )}
                    </div>
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      {formatDate(a.createdAt, locale)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
