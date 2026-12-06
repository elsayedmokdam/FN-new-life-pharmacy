"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FiCheckCircle,
  FiMail,
  FiMessageCircle,
  FiPhone,
  FiRefreshCw,
} from "react-icons/fi";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import Money from "@/components/shared/money/Money";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import { useT } from "@/i18n/LocaleProvider";
import { formatDateTime } from "@/lib/format";
import {
  fulfillAdminUpgradeRequestAction,
  listAdminUpgradeRequestsAction,
  updateAdminUpgradeRequestAction,
} from "@/services/actions/upgradeRequest.action";
import { notify } from "@/services/utils/helpers/alerts";
import type {
  SubscriptionUpgradeRequest,
  UpgradeRequestListResponse,
  UpgradeRequestStatus,
} from "@/services/types/upgradeRequest_interface";

const ALL_STATUSES: UpgradeRequestStatus[] = [
  "pending",
  "contacted",
  "negotiating",
  "approved",
  "completed",
  "rejected",
  "cancelled",
];

export default function UpgradeRequestsTab({
  onFulfilled,
}: {
  onFulfilled?: () => void;
}) {
  const { t, locale } = useT();
  const [data, setData] = useState<UpgradeRequestListResponse>({
    count: 0,
    data: [],
    meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<SubscriptionUpgradeRequest | null>(
    null,
  );
  const [nextStatus, setNextStatus] = useState<UpgradeRequestStatus>("contacted");
  const [internalNote, setInternalNote] = useState("");
  const [ownerNote, setOwnerNote] = useState("");
  const [saving, setSaving] = useState(false);

  const [fulfillTarget, setFulfillTarget] =
    useState<SubscriptionUpgradeRequest | null>(null);
  const [fulfillAmountMajor, setFulfillAmountMajor] = useState("");
  const [fulfillRefNote, setFulfillRefNote] = useState("");
  const [fulfillVoucher, setFulfillVoucher] = useState<File | null>(null);
  const [fulfilling, setFulfilling] = useState(false);

  const load = useCallback(
    async (page = 1) => {
      setLoading(true);
      const res = await listAdminUpgradeRequestsAction({
        page,
        limit: 20,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      setLoading(false);
      if (res.ok && res.data?.data) {
        setData(res.data.data);
      } else if (!res.ok) {
        notify.apiError(res.error);
      }
    },
    [statusFilter, search],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await listAdminUpgradeRequestsAction({
        page: 1,
        limit: 20,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      if (cancelled) return;
      setLoading(false);
      if (res.ok && res.data?.data) {
        setData(res.data.data);
      } else if (!res.ok) {
        notify.apiError(res.error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [statusFilter, search]);

  const openManage = (row: SubscriptionUpgradeRequest) => {
    setSelected(row);
    setNextStatus(row.status);
    setOwnerNote(row.ownerVisibleNote || "");
    setInternalNote("");
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    const res = await updateAdminUpgradeRequestAction(selected._id, {
      status: nextStatus,
      ownerVisibleNote: ownerNote.trim() || null,
      ...(internalNote.trim() ? { internalNote: internalNote.trim() } : {}),
    });
    setSaving(false);
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("app.updatedSuccess"));
    setSelected(null);
    await load(data.meta.page);
  };

  const openFulfill = (row: SubscriptionUpgradeRequest) => {
    setFulfillTarget(row);
    setFulfillAmountMajor(
      String((row.requestedPlanSnapshot.priceMinor ?? 0) / 100),
    );
    setFulfillRefNote(`Cash upgrade for ${row.referenceNumber}`);
    setFulfillVoucher(null);
  };

  const handleFulfill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fulfillTarget) return;
    const minor = Math.round(Number(fulfillAmountMajor) * 100);
    if (!Number.isFinite(minor) || minor < 0) {
      return notify.error(t("app.invalidAmount"));
    }
    const fd = new FormData();
    fd.append("amountMinor", String(minor));
    if (fulfillRefNote.trim()) {
      fd.append("referenceNote", fulfillRefNote.trim());
    }
    if (fulfillVoucher) {
      fd.append("voucher", fulfillVoucher);
    }
    setFulfilling(true);
    const res = await fulfillAdminUpgradeRequestAction(fulfillTarget._id, fd);
    setFulfilling(false);
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("upgradeRequest.fulfilledSuccess"));
    setFulfillTarget(null);
    await load(data.meta.page);
    onFulfilled?.();
  };

  const summary = data.summary || ({} as Record<UpgradeRequestStatus, number>);

  const columns: Column<SubscriptionUpgradeRequest>[] = [
    {
      key: "ref",
      header: t("upgradeRequest.referenceNumber"),
      cell: (r) => (
        <div>
          <div className="font-mono text-xs font-bold">{r.referenceNumber}</div>
          <div className="text-[11px] text-muted-foreground">
            {formatDateTime(r.createdAt, locale)}
          </div>
        </div>
      ),
    },
    {
      key: "pharmacy",
      header: t("owners.pharmacyName"),
      cell: (r) => (
        <div>
          <div className="font-semibold">{r.ownerSnapshot?.pharmacyName}</div>
          <div className="text-xs text-muted-foreground">
            {r.ownerSnapshot?.fullName} • {r.ownerSnapshot?.email}
          </div>
        </div>
      ),
    },
    {
      key: "plans",
      header: t("upgradeRequest.planChange"),
      cell: (r) => (
        <div className="text-xs">
          <div className="text-muted-foreground">
            {r.currentPlanSnapshot?.name || "—"} →
          </div>
          <div className="font-bold text-main-color">
            {r.requestedPlanSnapshot.name}
          </div>
          <Money
            minor={r.requestedPlanSnapshot.priceMinor}
            currency={r.requestedPlanSnapshot.currency}
          />
        </div>
      ),
    },
    {
      key: "contact",
      header: t("upgradeRequest.preferredContactMethod"),
      cell: (r) => {
        const contactVal = r.preferredContactValue || r.ownerSnapshot?.phone || r.ownerSnapshot?.email;
        const digits = (contactVal || "").replace(/\D/g, "");
        return (
          <div className="space-y-1 text-xs">
            <div className="font-semibold uppercase text-muted-foreground">
              {r.preferredContactMethod}
            </div>
            {contactVal && <div dir="ltr">{contactVal}</div>}
            <div className="flex items-center gap-2">
              {r.ownerSnapshot?.phone && (
                <a
                  href={`tel:${r.ownerSnapshot.phone}`}
                  className="text-main-color hover:underline"
                  title="Call"
                >
                  <FiPhone className="size-3.5" />
                </a>
              )}
              {digits.length >= 8 && (
                <a
                  href={`https://wa.me/${digits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-emerald-600 hover:underline"
                  title="WhatsApp"
                >
                  <FiMessageCircle className="size-3.5" />
                </a>
              )}
              {r.ownerSnapshot?.email && (
                <a
                  href={`mailto:${r.ownerSnapshot.email}`}
                  className="text-main-color hover:underline"
                  title="Email"
                >
                  <FiMail className="size-3.5" />
                </a>
              )}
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
      key: "actions",
      header: t("app.actions"),
      align: "end",
      cell: (r) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          <AppButton size="sm" variant="outline" onClick={() => openManage(r)}>
            {t("upgradeRequest.manage")}
          </AppButton>
          {!["completed", "rejected", "cancelled"].includes(r.status) && (
            <AppButton size="sm" onClick={() => openFulfill(r)}>
              <FiCheckCircle className="size-3.5" />
              {t("upgradeRequest.fulfillCash")}
            </AppButton>
          )}
        </div>
      ),
    },
  ];

  const inputCls =
    "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-main-color";

  return (
    <div className="space-y-4">
      {/* Summary pills */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
        {ALL_STATUSES.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(statusFilter === st ? "" : st)}
            className={`cursor-pointer rounded-xl border p-2.5 text-start transition ${
              statusFilter === st
                ? "border-main-color bg-main-color/10"
                : "border-border bg-card hover:bg-muted/40"
            }`}
          >
            <div className="text-[11px] font-medium text-muted-foreground">
              {t(`status.${st}`) || st}
            </div>
            <div className="num mt-0.5 text-lg font-bold">{summary[st] ?? 0}</div>
          </button>
        ))}
      </div>

      {/* Filter toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          className="w-full max-w-xs rounded-xl border border-border bg-background px-3 py-2 text-sm"
          placeholder={t("upgradeRequest.searchPlaceholder")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <AppButton
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void load(1)}
        >
          <FiRefreshCw className="size-3.5" />
          {t("app.refresh")}
        </AppButton>
      </div>

      <DataTable
        columns={columns}
        rows={data.data}
        rowKey={(r) => r._id}
        loading={loading}
      />

      <TablePagination
        meta={data.meta}
        onPage={(p) => void load(p)}
      />

      {/* Manage Request Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={
          selected
            ? `${t("upgradeRequest.manage")} — ${selected.referenceNumber}`
            : ""
        }
        size="lg"
      >
        {selected && (
          <form onSubmit={handleUpdate} className="space-y-4">
            <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs space-y-1">
              <div>
                <strong>{selected.ownerSnapshot.pharmacyName}</strong> (
                {selected.ownerSnapshot.fullName})
              </div>
              <div>
                {t("upgradeRequest.targetPlan")}:{" "}
                <strong>{selected.requestedPlanSnapshot.name}</strong>
              </div>
              {selected.ownerMessage && (
                <div className="pt-1 text-muted-foreground">
                  &ldquo;{selected.ownerMessage}&rdquo;
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("app.status")}
              </label>
              <select
                className={inputCls}
                value={nextStatus}
                onChange={(e) =>
                  setNextStatus(e.target.value as UpgradeRequestStatus)
                }
              >
                {ALL_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {t(`status.${st}`) || st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("upgradeRequest.ownerVisibleNote")}
              </label>
              <textarea
                rows={2}
                className={inputCls}
                value={ownerNote}
                onChange={(e) => setOwnerNote(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("upgradeRequest.addInternalNote")}
              </label>
              <textarea
                rows={2}
                className={inputCls}
                placeholder={t("upgradeRequest.internalNoteHint")}
                value={internalNote}
                onChange={(e) => setInternalNote(e.target.value)}
              />
            </div>

            {selected.internalNotes && selected.internalNotes.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs">
                <div className="font-bold text-amber-700 dark:text-amber-300">
                  {t("upgradeRequest.internalNotesHistory")}
                </div>
                {selected.internalNotes.map((n) => (
                  <div
                    key={n._id}
                    className="border-t border-amber-500/20 pt-1.5"
                  >
                    <p>{n.note}</p>
                    <div className="text-[10px] text-muted-foreground">
                      {formatDateTime(n.createdAt, locale)}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <AppButton
                type="button"
                variant="outline"
                onClick={() => setSelected(null)}
              >
                {t("app.cancel")}
              </AppButton>
              <AppButton type="submit" loading={saving}>
                {t("app.save")}
              </AppButton>
            </div>
          </form>
        )}
      </Modal>

      {/* Manual Cash Fulfillment Modal */}
      <Modal
        open={Boolean(fulfillTarget)}
        onClose={() => setFulfillTarget(null)}
        title={t("upgradeRequest.fulfillModalTitle")}
      >
        {fulfillTarget && (
          <form onSubmit={handleFulfill} className="space-y-4">
            <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs">
              <div>
                <strong>{fulfillTarget.ownerSnapshot.pharmacyName}</strong> →{" "}
                <strong>{fulfillTarget.requestedPlanSnapshot.name}</strong>
              </div>
              <div className="mt-1 text-muted-foreground">
                {t("upgradeRequest.fulfillCashHint")}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("owners.cashAmount")} ({fulfillTarget.requestedPlanSnapshot.currency})
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                dir="ltr"
                className={inputCls}
                value={fulfillAmountMajor}
                onChange={(e) => setFulfillAmountMajor(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("subscription.referenceNote")}
              </label>
              <input
                className={inputCls}
                value={fulfillRefNote}
                onChange={(e) => setFulfillRefNote(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("subscription.voucherOptional")}
              </label>
              <input
                type="file"
                accept="image/*,application/pdf"
                className="block w-full text-xs"
                onChange={(e) => setFulfillVoucher(e.target.files?.[0] ?? null)}
              />
            </div>

            <div className="flex justify-end gap-2">
              <AppButton
                type="button"
                variant="outline"
                onClick={() => setFulfillTarget(null)}
              >
                {t("app.cancel")}
              </AppButton>
              <AppButton type="submit" loading={fulfilling}>
                {t("upgradeRequest.confirmFulfill")}
              </AppButton>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
