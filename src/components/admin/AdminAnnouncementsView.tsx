"use client";

import { useState } from "react";
import { FiArchive, FiPlus } from "react-icons/fi";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import { useT } from "@/i18n/LocaleProvider";
import { formatDateTime } from "@/lib/format";
import {
  createAdminAnnouncementAction,
  listAdminAnnouncementsAction,
  updateAdminAnnouncementAction,
} from "@/services/actions/announcements.action";
import { notify } from "@/services/utils/helpers/alerts";
import type {
  AdminAnnouncement,
  AnnouncementPriority,
  AnnouncementTargetScope,
  AnnouncementType,
} from "@/services/announcements/announcements.repo";
import type { SubscriptionPlan } from "@/services/types/subscription_interface";

export default function AdminAnnouncementsView({
  initial,
  plans = [],
}: {
  initial: AdminAnnouncement[];
  plans?: SubscriptionPlan[];
}) {
  const { t, locale } = useT();
  const [rows, setRows] = useState(initial);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState("");
  const [titleAr, setTitleAr] = useState("");
  const [body, setBody] = useState("");
  const [bodyAr, setBodyAr] = useState("");
  const [type, setType] = useState<AnnouncementType>("platform_update");
  const [priority, setPriority] = useState<AnnouncementPriority>("info");
  const [targetScope, setTargetScope] =
    useState<AnnouncementTargetScope>("all");
  const [targetPlanIds, setTargetPlanIds] = useState<string[]>([]);
  const [expiresAt, setExpiresAt] = useState("");
  const [actionUrl, setActionUrl] = useState("");

  const refresh = async () => {
    const res = await listAdminAnnouncementsAction({ page: 1, limit: 50 });
    if (res.ok && res.data?.data) setRows(res.data.data.data);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await createAdminAnnouncementAction({
      title: title.trim(),
      titleAr: titleAr.trim() || null,
      body: body.trim(),
      bodyAr: bodyAr.trim() || null,
      type,
      priority,
      targetScope,
      targetPlanIds: targetScope === "plans" ? targetPlanIds : [],
      expiresAt: expiresAt || null,
      actionUrl: actionUrl.trim() || null,
      status: "published",
    });
    setSaving(false);
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("announcements.createdSuccess"));
    setOpen(false);
    setTitle("");
    setTitleAr("");
    setBody("");
    setBodyAr("");
    setActionUrl("");
    setExpiresAt("");
    await refresh();
  };

  const handleArchive = async (a: AdminAnnouncement) => {
    const res = await updateAdminAnnouncementAction(a._id, {
      status: "archived",
    });
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("app.updatedSuccess"));
    await refresh();
  };

  const columns: Column<AdminAnnouncement>[] = [
    {
      key: "title",
      header: t("announcements.titleLabel"),
      cell: (a) => (
        <div>
          <div className="font-semibold">{a.title}</div>
          {a.titleAr && (
            <div className="text-xs text-muted-foreground" dir="rtl">
              {a.titleAr}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "type",
      header: t("announcements.typeLabel"),
      cell: (a) => (
        <div className="text-xs">
          <div>{a.type.replace(/_/g, " ")}</div>
          <div className="text-muted-foreground">{a.targetScope}</div>
        </div>
      ),
    },
    {
      key: "priority",
      header: t("support.priority"),
      cell: (a) => <StatusBadge value={a.priority} />,
    },
    {
      key: "status",
      header: t("app.status"),
      cell: (a) => <StatusBadge value={a.status} />,
    },
    {
      key: "dates",
      header: t("app.date"),
      cell: (a) => (
        <div className="text-xs text-muted-foreground">
          {formatDateTime(a.publishAt, locale)}
        </div>
      ),
    },
    {
      key: "actions",
      header: t("app.actions"),
      align: "end",
      cell: (a) =>
        a.status !== "archived" ? (
          <AppButton
            size="sm"
            variant="outline"
            onClick={() => void handleArchive(a)}
          >
            <FiArchive className="size-3.5" />
            {t("announcements.archiveBtn")}
          </AppButton>
        ) : (
          "—"
        ),
    },
  ];

  const inputCls =
    "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-main-color";

  return (
    <div className="space-y-4 p-4 lg:p-6">
      <div className="flex justify-end">
        <AppButton onClick={() => setOpen(true)}>
          <FiPlus className="size-4" />
          {t("announcements.newBtn")}
        </AppButton>
      </div>

      <DataTable columns={columns} rows={rows} rowKey={(a) => a._id} />

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t("announcements.newBtn")}
        size="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("announcements.titleEn")}
              </label>
              <input
                required
                className={inputCls}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("announcements.titleAr")}
              </label>
              <input
                dir="rtl"
                className={inputCls}
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("announcements.bodyEn")}
              </label>
              <textarea
                required
                rows={3}
                className={inputCls}
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("announcements.bodyAr")}
              </label>
              <textarea
                dir="rtl"
                rows={3}
                className={inputCls}
                value={bodyAr}
                onChange={(e) => setBodyAr(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("announcements.typeLabel")}
              </label>
              <select
                className={inputCls}
                value={type}
                onChange={(e) => setType(e.target.value as AnnouncementType)}
              >
                <option value="platform_update">Platform Update</option>
                <option value="new_feature">New Feature</option>
                <option value="maintenance">Maintenance</option>
                <option value="important_notice">Important Notice</option>
                <option value="security_notice">Security Notice</option>
                <option value="promotion">Promotion</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("support.priority")}
              </label>
              <select
                className={inputCls}
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as AnnouncementPriority)
                }
              >
                <option value="info">Info</option>
                <option value="important">Important</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("announcements.targetScope")}
              </label>
              <select
                className={inputCls}
                value={targetScope}
                onChange={(e) =>
                  setTargetScope(e.target.value as AnnouncementTargetScope)
                }
              >
                <option value="all">{t("announcements.scopeAll")}</option>
                <option value="plans">{t("announcements.scopePlans")}</option>
              </select>
            </div>
          </div>

          {targetScope === "plans" && plans.length > 0 && (
            <div className="flex flex-wrap gap-2 rounded-xl border border-border bg-muted/20 p-3 text-xs">
              {plans.map((p) => {
                const checked = targetPlanIds.includes(p._id);
                return (
                  <label key={p._id} className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setTargetPlanIds((prev) =>
                          e.target.checked
                            ? [...prev, p._id]
                            : prev.filter((id) => id !== p._id),
                        )
                      }
                    />
                    {p.name}
                  </label>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("announcements.actionUrl")}
              </label>
              <input
                dir="ltr"
                placeholder="/owner/subscription"
                className={inputCls}
                value={actionUrl}
                onChange={(e) => setActionUrl(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("announcements.expiresAt")}
              </label>
              <input
                type="date"
                dir="ltr"
                className={inputCls}
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <AppButton
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              {t("app.cancel")}
            </AppButton>
            <AppButton type="submit" loading={saving}>
              {t("announcements.publishBtn")}
            </AppButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
