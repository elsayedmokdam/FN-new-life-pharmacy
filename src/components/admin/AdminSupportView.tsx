"use client";

import { useCallback, useEffect, useState } from "react";
import { FiLock, FiPaperclip, FiRefreshCw, FiSend } from "react-icons/fi";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import { useT } from "@/i18n/LocaleProvider";
import { formatDateTime } from "@/lib/format";
import {
  listAdminSupportTicketsAction,
  replyAdminSupportTicketAction,
  updateAdminSupportTicketAction,
} from "@/services/actions/support.action";
import { notify } from "@/services/utils/helpers/alerts";
import type {
  SupportTicket,
  SupportTicketListResponse,
  SupportTicketPriority,
  SupportTicketStatus,
} from "@/services/support/support.repo";

const TICKET_STATUSES: SupportTicketStatus[] = [
  "open",
  "in_progress",
  "waiting_for_owner",
  "resolved",
  "closed",
];

export default function AdminSupportView({
  initial,
}: {
  initial: SupportTicketListResponse;
}) {
  const { t, locale } = useT();
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");

  const [active, setActive] = useState<SupportTicket | null>(null);
  const [replyText, setReplyText] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [nextStatus, setNextStatus] = useState<SupportTicketStatus>("waiting_for_owner");
  const [replying, setReplying] = useState(false);

  const load = useCallback(
    async (page = 1) => {
      setLoading(true);
      const res = await listAdminSupportTicketsAction({
        page,
        limit: 20,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      setLoading(false);
      if (res.ok && res.data?.data) setData(res.data.data);
    },
    [statusFilter, search],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await listAdminSupportTicketsAction({
        page: 1,
        limit: 20,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      if (!cancelled && res.ok && res.data?.data) setData(res.data.data);
    })();
    return () => {
      cancelled = true;
    };
  }, [statusFilter, search]);

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !replyText.trim()) return;
    const fd = new FormData();
    fd.append("message", replyText.trim());
    fd.append("isInternal", String(isInternal));
    if (!isInternal) fd.append("nextStatus", nextStatus);

    setReplying(true);
    const res = await replyAdminSupportTicketAction(active._id, fd);
    setReplying(false);
    if (!res.ok) return notify.apiError(res.error);

    setActive(res.data.data);
    setReplyText("");
    notify.success(
      isInternal ? t("support.internalNoteAdded") : t("support.replySent"),
    );
    await load(data.meta.page);
  };

  const handleMetaUpdate = async (
    id: string,
    patch: { status?: SupportTicketStatus; priority?: SupportTicketPriority },
  ) => {
    const res = await updateAdminSupportTicketAction(id, patch);
    if (!res.ok) return notify.apiError(res.error);
    setActive(res.data.data);
    notify.success(t("app.updatedSuccess"));
    await load(data.meta.page);
  };

  const summary = data.summary || ({} as Record<SupportTicketStatus, number>);

  const columns: Column<SupportTicket>[] = [
    {
      key: "num",
      header: t("support.ticketNumber"),
      cell: (r) => (
        <div>
          <div className="font-mono text-xs font-bold">{r.ticketNumber}</div>
          <div className="text-[11px] text-muted-foreground">
            {formatDateTime(r.lastActivityAt, locale)}
          </div>
        </div>
      ),
    },
    {
      key: "subject",
      header: t("support.subject"),
      cell: (r) => (
        <div>
          <div className="font-semibold">{r.subject}</div>
          <div className="text-xs text-muted-foreground">
            {r.pharmacyNameSnapshot} • {r.ownerEmailSnapshot}
          </div>
        </div>
      ),
    },
    {
      key: "priority",
      header: t("support.priority"),
      cell: (r) => <StatusBadge value={r.priority} />,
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
        <AppButton
          size="sm"
          variant="outline"
          onClick={() => {
            setActive(r);
            setNextStatus(r.status === "open" ? "waiting_for_owner" : r.status);
          }}
        >
          {t("support.openThread")}
        </AppButton>
      ),
    },
  ];

  const inputCls =
    "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-main-color";

  return (
    <div className="space-y-4 p-4 lg:p-6">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        {TICKET_STATUSES.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(statusFilter === st ? "" : st)}
            className={`cursor-pointer rounded-xl border p-3 text-start transition ${
              statusFilter === st
                ? "border-main-color bg-main-color/10"
                : "border-border bg-card hover:bg-muted/40"
            }`}
          >
            <div className="text-xs text-muted-foreground">
              {t(`status.${st}`) || st}
            </div>
            <div className="num mt-0.5 text-xl font-bold">{summary[st] ?? 0}</div>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          className="w-full max-w-xs rounded-xl border border-border bg-background px-3 py-2 text-sm"
          placeholder={t("support.searchTicketsPlaceholder")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <AppButton variant="outline" size="sm" onClick={() => void load(1)}>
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
      <TablePagination meta={data.meta} onPage={(p) => void load(p)} />

      <Modal
        open={Boolean(active)}
        onClose={() => setActive(null)}
        title={active ? `${active.ticketNumber} — ${active.subject}` : ""}
        size="lg"
      >
        {active && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 p-3 text-xs">
              <div>
                <strong>{active.pharmacyNameSnapshot}</strong> (
                {active.ownerEmailSnapshot})
              </div>
              <div className="flex items-center gap-2">
                <select
                  className="rounded-lg border border-border bg-background px-2 py-1 text-xs"
                  value={active.status}
                  onChange={(e) =>
                    void handleMetaUpdate(active._id, {
                      status: e.target.value as SupportTicketStatus,
                    })
                  }
                >
                  {TICKET_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {t(`status.${st}`) || st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="max-h-72 space-y-2.5 overflow-y-auto rounded-xl border border-border bg-muted/20 p-3">
              {active.messages.map((m) => (
                <div
                  key={m._id}
                  className={`rounded-xl border p-3 text-xs ${
                    m.isInternal
                      ? "border-amber-500/40 bg-amber-500/10"
                      : m.senderRole === "super_admin"
                        ? "border-main-color/30 bg-main-color/5"
                        : "border-border bg-card"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-bold">
                    <span className="flex items-center gap-1.5">
                      {m.isInternal && (
                        <FiLock className="size-3 text-amber-600" />
                      )}
                      {m.senderName || m.senderRole}
                      {m.isInternal && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-700 dark:text-amber-300">
                          {t("support.internalOnlyBadge")}
                        </span>
                      )}
                    </span>
                    <span className="font-normal text-muted-foreground">
                      {formatDateTime(m.createdAt, locale)}
                    </span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap">{m.body}</p>
                  {m.attachmentFileIds && m.attachmentFileIds.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {m.attachmentFileIds.map((fid) => (
                        <a
                          key={fid}
                          href={`/api/files/${fid}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-main-color hover:underline"
                        >
                          <FiPaperclip className="size-3" />
                          {t("support.viewAttachment")}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleReply} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={isInternal}
                    onChange={(e) => setIsInternal(e.target.checked)}
                    className="accent-amber-600"
                  />
                  {t("support.internalNoteToggle")}
                </label>
                {!isInternal && (
                  <select
                    className="rounded-lg border border-border bg-background px-2 py-1 text-xs"
                    value={nextStatus}
                    onChange={(e) =>
                      setNextStatus(e.target.value as SupportTicketStatus)
                    }
                  >
                    {TICKET_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {t(`status.${st}`) || st}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <textarea
                rows={3}
                required
                className={inputCls}
                placeholder={
                  isInternal
                    ? t("support.internalNotePlaceholder")
                    : t("support.replyPlaceholder")
                }
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
              />
              <div className="flex justify-end">
                <AppButton type="submit" loading={replying}>
                  <FiSend className="size-3.5" />
                  {isInternal
                    ? t("support.addInternalNoteBtn")
                    : t("support.sendReply")}
                </AppButton>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}
