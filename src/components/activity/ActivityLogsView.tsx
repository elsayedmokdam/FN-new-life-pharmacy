"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import { useT } from "@/i18n/LocaleProvider";
import { formatDateTime } from "@/lib/format";
import { useAppSelector } from "@/redux/store/hooks";
import { getActivityLogsAction } from "@/services/actions/activityLogs.action";
import { notify } from "@/services/utils/helpers/alerts";
import type { Paginated } from "@/services/types/api_interface";
import type { ActivityLogItem } from "@/services/types/notification_interface";

export default function ActivityLogsView({
  initial,
  isOwner,
}: {
  initial: Paginated<ActivityLogItem>;
  isOwner: boolean;
}) {
  const { t, locale } = useT();
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);
  const [data, setData] = useState(initial);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState("createdAt:desc");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [pending, startTransition] = useTransition();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    let cancelled = false;
    startTransition(async () => {
      const res = await getActivityLogsAction({
        page,
        limit: 25,
        sort,
        branchId: isOwner && selectedBranchId ? selectedBranchId : undefined,
        from: from || undefined,
        to: to || undefined,
      });
      if (cancelled) return;
      if (res.ok) setData(res.data.data);
      else notify.apiError(res.error);
    });
    return () => {
      cancelled = true;
    };
  }, [page, sort, from, to, selectedBranchId, isOwner]);

  const columns: Column<ActivityLogItem>[] = [
    {
      key: "createdAt",
      header: t("app.date"),
      sortKey: "createdAt",
      cell: (r) => (
        <span className="text-xs whitespace-nowrap">
          {formatDateTime(r.createdAt, locale)}
        </span>
      ),
    },
    {
      key: "user",
      header: t("audit.user"),
      cell: (r) => (
        <div>
          <div className="font-semibold text-xs">{r.user?.fullName || "—"}</div>
          {r.user?.role && (
            <div className="text-[11px] text-muted-foreground">
              {t(`roles.${r.user.role}`)}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "action",
      header: t("audit.action"),
      sortKey: "action",
      cell: (r) => <StatusBadge value="info" label={r.action} />,
    },
    ...(isOwner
      ? [
          {
            key: "branch",
            header: t("purchase.branch"),
            cell: (r: ActivityLogItem) => (
              <span className="text-xs">{r.branch?.name || "—"}</span>
            ),
          },
        ]
      : []),
    {
      key: "entity",
      header: t("audit.entity"),
      cell: (r) => (
        <span className="text-xs text-muted-foreground">
          {r.reason || r.entityType || "—"}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4 p-4 lg:p-6">
      <DataTable
        columns={columns}
        rows={data.data}
        rowKey={(r) => r._id}
        loading={pending}
        sort={sort}
        onSort={(s) => {
          setPage(1);
          setSort(s);
        }}
        storageKey="audit-logs"
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              aria-label={t("period.from")}
              value={from}
              onChange={(e) => {
                setPage(1);
                setFrom(e.target.value);
              }}
              className="h-9 rounded-xl border border-input bg-background px-2.5 text-xs"
            />
            <input
              type="date"
              aria-label={t("period.to")}
              value={to}
              onChange={(e) => {
                setPage(1);
                setTo(e.target.value);
              }}
              className="h-9 rounded-xl border border-input bg-background px-2.5 text-xs"
            />
          </div>
        }
      />
      <TablePagination meta={data.meta} onPage={setPage} />
    </div>
  );
}
