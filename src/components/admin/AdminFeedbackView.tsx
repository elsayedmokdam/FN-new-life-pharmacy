"use client";

import { useState } from "react";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import { useT } from "@/i18n/LocaleProvider";
import { formatDateTime } from "@/lib/format";
import {
  listAdminFeedbackAction,
  updateAdminFeedbackAction,
} from "@/services/actions/feedback.action";
import { notify } from "@/services/utils/helpers/alerts";
import type {
  FeedbackStatus,
  PlatformFeedbackItem,
} from "@/services/feedback/feedback.repo";

const FEEDBACK_STATUSES: FeedbackStatus[] = [
  "under_review",
  "planned",
  "implemented",
  "rejected",
];

export default function AdminFeedbackView({
  initial,
}: {
  initial: PlatformFeedbackItem[];
}) {
  const { t, locale } = useT();
  const [rows, setRows] = useState(initial);
  const [selected, setSelected] = useState<PlatformFeedbackItem | null>(null);
  const [status, setStatus] = useState<FeedbackStatus>("under_review");
  const [adminResponse, setAdminResponse] = useState("");
  const [internalNote, setInternalNote] = useState("");
  const [saving, setSaving] = useState(false);

  const openReview = (item: PlatformFeedbackItem) => {
    setSelected(item);
    setStatus(item.status);
    setAdminResponse(item.adminResponse || "");
    setInternalNote("");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    const res = await updateAdminFeedbackAction(selected._id, {
      status,
      adminResponse: adminResponse.trim() || null,
      ...(internalNote.trim() ? { internalNote: internalNote.trim() } : {}),
    });
    setSaving(false);
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("app.updatedSuccess"));
    setSelected(null);
    const listRes = await listAdminFeedbackAction({ page: 1, limit: 50 });
    if (listRes.ok && listRes.data?.data) setRows(listRes.data.data.data);
  };

  const columns: Column<PlatformFeedbackItem>[] = [
    {
      key: "ref",
      header: t("upgradeRequest.referenceNumber"),
      cell: (r) => (
        <span className="font-mono text-xs font-bold">{r.referenceNumber}</span>
      ),
    },
    {
      key: "title",
      header: t("feedback.titleLabel"),
      cell: (r) => (
        <div>
          <div className="font-semibold">{r.title}</div>
          <div className="text-xs text-muted-foreground">
            {r.pharmacyNameSnapshot} • {t(`feedback.cat_${r.category}`) || r.category}
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: t("app.status"),
      cell: (r) => <StatusBadge value={r.status} />,
    },
    {
      key: "date",
      header: t("app.date"),
      cell: (r) => formatDateTime(r.createdAt, locale),
    },
    {
      key: "actions",
      header: t("app.actions"),
      align: "end",
      cell: (r) => (
        <AppButton size="sm" variant="outline" onClick={() => openReview(r)}>
          {t("feedback.reviewBtn")}
        </AppButton>
      ),
    },
  ];

  const inputCls =
    "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-main-color";

  return (
    <div className="space-y-4 p-4 lg:p-6">
      <DataTable columns={columns} rows={rows} rowKey={(r) => r._id} />

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.referenceNumber} — ${selected.title}` : ""}
        size="lg"
      >
        {selected && (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs">
              <div className="font-bold">{selected.pharmacyNameSnapshot}</div>
              <p className="mt-1 whitespace-pre-wrap text-foreground">
                {selected.description}
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("app.status")}
              </label>
              <select
                className={inputCls}
                value={status}
                onChange={(e) => setStatus(e.target.value as FeedbackStatus)}
              >
                {FEEDBACK_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {t(`status.${st}`) || st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("feedback.adminResponse")}
              </label>
              <textarea
                rows={3}
                className={inputCls}
                placeholder={t("feedback.responsePlaceholder")}
                value={adminResponse}
                onChange={(e) => setAdminResponse(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("upgradeRequest.addInternalNote")}
              </label>
              <textarea
                rows={2}
                className={inputCls}
                value={internalNote}
                onChange={(e) => setInternalNote(e.target.value)}
              />
            </div>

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
    </div>
  );
}
