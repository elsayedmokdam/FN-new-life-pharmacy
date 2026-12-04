"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  FiArrowUpRight,
  FiCheck,
  FiCheckCircle,
  FiCheckSquare,
} from "react-icons/fi";
import AppButton from "@/components/shared/app-button/AppButton";
import FilterSelect from "@/components/shared/filter-select/FilterSelect";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import IsEmpty from "@/components/shared/is-empty/IsEmpty";
import { useT } from "@/i18n/LocaleProvider";
import { useSingleFlight } from "@/hooks/useSingleFlight";
import { invalidateAfterMutation } from "@/lib/cacheInvalidation";
import { formatDateTime } from "@/lib/format";
import { useAppDispatch } from "@/redux/store/hooks";
import { setUnread } from "@/redux/store/slices/uiSlice";
import {
  getNotificationsAction,
  markAllNotificationsReadAction,
  markNotificationReadAction,
  resolveNotificationAction,
} from "@/services/actions/notifications.action";
import { notify } from "@/services/utils/helpers/alerts";
import type { Paginated } from "@/services/types/api_interface";
import type { NotificationItem } from "@/services/types/notification_interface";

export default function NotificationsView({
  initial,
}: {
  initial: Paginated<NotificationItem>;
}) {
  const { t, locale } = useT();
  const dispatch = useAppDispatch();
  const [data, setData] = useState(initial);
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"" | "active" | "resolved">(
    "",
  );
  const [pending, startTransition] = useTransition();
  const singleFlight = useSingleFlight();
  const first = useRef(true);

  const fetchList = (
    nextPage = page,
    nextUnread = unreadOnly,
    nextStatus = statusFilter,
    isCancelled?: () => boolean,
  ) => {
    startTransition(async () => {
      const res = await getNotificationsAction({
        page: nextPage,
        limit: 20,
        unread: nextUnread ? "true" : undefined,
        status: nextStatus || undefined,
      });
      if (isCancelled?.()) return;
      if (!res.ok) return notify.apiError(res.error);
      setData(res.data.data);
      dispatch(setUnread(res.data.data.meta.unreadCount ?? 0));
    });
  };

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    let cancelled = false;
    fetchList(page, unreadOnly, statusFilter, () => cancelled);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, unreadOnly, statusFilter]);

  const onMarkRead = (id: string) => {
    void singleFlight.run(
      `read:${id}`,
      () =>
        new Promise<void>((resolve) => {
          startTransition(async () => {
            try {
              const res = await markNotificationReadAction(id);
              if (!res.ok) return notify.apiError(res.error);
              invalidateAfterMutation("notification_mutated");
              fetchList();
            } finally {
              resolve();
            }
          });
        }),
    );
  };

  const onResolve = (id: string) => {
    void singleFlight.run(
      `resolve:${id}`,
      () =>
        new Promise<void>((resolve) => {
          startTransition(async () => {
            try {
              const res = await resolveNotificationAction(id);
              if (!res.ok) return notify.apiError(res.error);
              notify.success(t("app.updatedSuccess"));
              invalidateAfterMutation("notification_mutated");
              fetchList();
            } finally {
              resolve();
            }
          });
        }),
    );
  };

  const onMarkAll = () => {
    void singleFlight.run(
      "mark-all",
      () =>
        new Promise<void>((resolve) => {
          startTransition(async () => {
            try {
              const res = await markAllNotificationsReadAction();
              if (!res.ok) return notify.apiError(res.error);
              notify.success(t("app.updatedSuccess"));
              invalidateAfterMutation("notification_mutated");
              fetchList(1, unreadOnly, statusFilter);
            } finally {
              resolve();
            }
          });
        }),
    );
  };

  return (
    <div className="space-y-4 p-4 lg:p-6">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:justify-start sm:gap-3">
          <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-xl border border-border/70 bg-card px-3 py-1.5 text-sm font-medium transition hover:bg-muted/40 sm:min-h-0 sm:rounded-none sm:border-0 sm:bg-transparent sm:px-0 sm:py-0 sm:hover:bg-transparent">
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(e) => {
                setPage(1);
                setUnreadOnly(e.target.checked);
              }}
              className="size-4 shrink-0 accent-main-color"
            />
            <span>{t("notification.unreadOnly")}</span>
          </label>

          <FilterSelect
            value={statusFilter}
            onChange={(v) => {
              setPage(1);
              setStatusFilter(v as "" | "active" | "resolved");
            }}
            allLabel={t("app.all")}
            options={[
              { value: "active", label: t("notification.activeOnly") },
              { value: "resolved", label: t("notification.resolvedOnly") },
            ]}
          />
        </div>

        <AppButton
          size="sm"
          variant="outline"
          loading={pending}
          onClick={onMarkAll}
          className="w-full justify-center sm:w-auto"
        >
          <FiCheckCircle className="size-4 shrink-0" />
          <span>{t("notification.markAllRead")}</span>
        </AppButton>
      </div>

      {data.data.length === 0 ? (
        <IsEmpty message={t("app.noData")} />
      ) : (
        <div className="space-y-2.5 sm:space-y-3">
          {data.data.map((n) => {
            const hasActionLink = Boolean(
              n.actionUrl && n.actionUrl.startsWith("/"),
            );
            const hasSecondaryActions = !n.isRead || n.status !== "resolved";
            const hasAnyAction = hasActionLink || hasSecondaryActions;

            return (
              <div
                key={n._id}
                className={`flex flex-col gap-3 rounded-2xl border p-3.5 shadow-sm transition sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:p-4 ${
                  n.status === "resolved"
                    ? "border-border bg-card opacity-70"
                    : n.isRead
                      ? "border-border bg-card opacity-85"
                      : "border-main-color/40 bg-accent/20"
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <StatusBadge value={n.severity} />
                    {n.status && <StatusBadge value={n.status} />}
                    <span className="max-w-full truncate rounded bg-muted/50 px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground sm:bg-transparent sm:px-0 sm:py-0 sm:text-xs">
                      {n.type}
                    </span>
                    <span className="text-[11px] text-muted-foreground sm:text-xs">
                      · {formatDateTime(n.createdAt, locale)}
                    </span>
                  </div>

                  <h3 className="break-words text-sm font-bold leading-snug text-foreground sm:text-[15px]">
                    {locale === "ar" ? n.titleAr || n.title : n.title}
                  </h3>

                  <p className="break-words text-xs leading-relaxed text-muted-foreground">
                    {locale === "ar" ? n.messageAr || n.message : n.message}
                  </p>

                  {n.metadata && (
                    <div className="flex flex-wrap gap-1.5 pt-1 text-[11px] sm:gap-2">
                      {typeof n.metadata.currentStock === "number" && (
                        <span className="num rounded-md border border-border bg-muted/40 px-2 py-0.5">
                          {t("inventory.availableQty")}:{" "}
                          {n.metadata.currentStock}
                        </span>
                      )}
                      {typeof n.metadata.threshold === "number" && (
                        <span className="num rounded-md border border-border bg-muted/40 px-2 py-0.5">
                          {t("medicine.minThreshold")}: {n.metadata.threshold}
                        </span>
                      )}
                      {typeof n.metadata.suggestedReorderQty === "number" &&
                        n.metadata.suggestedReorderQty > 0 && (
                          <span className="num rounded-md border border-main-color/30 bg-main-color/10 px-2 py-0.5 font-semibold text-main-color">
                            {t("inventory.suggestedReorder")}:{" "}
                            {n.metadata.suggestedReorderQty}
                          </span>
                        )}
                      {n.metadata.planName && (
                        <span className="rounded-md border border-border bg-muted/40 px-2 py-0.5 font-semibold">
                          {n.metadata.planName}
                        </span>
                      )}
                      {typeof n.metadata.remainingDays === "number" && (
                        <span className="num rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-800 dark:text-amber-300">
                          {t("notification.remainingDays", {
                            days: n.metadata.remainingDays,
                          })}
                        </span>
                      )}
                      {typeof n.metadata.delayMinutes === "number" && (
                        <span className="num rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-800 dark:text-amber-300">
                          {t("attendance.delayMinutes", {
                            minutes: n.metadata.delayMinutes,
                          })}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {hasAnyAction && (
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2.5 sm:w-auto sm:shrink-0 sm:justify-end sm:border-t-0 sm:pt-0">
                    {hasActionLink && n.actionUrl && (
                      <Link
                        href={n.actionUrl}
                        className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-xl border border-main-color/40 bg-main-color/10 px-2.5 text-xs font-semibold text-main-color transition hover:bg-main-color/20 sm:flex-initial"
                      >
                        <span>{t("notification.openRecord")}</span>
                        <FiArrowUpRight className="size-3.5 shrink-0" />
                      </Link>
                    )}

                    {!n.isRead && (
                      <AppButton
                        size="sm"
                        variant="outline"
                        className="h-8 flex-1 justify-center sm:flex-initial"
                        onClick={() => onMarkRead(n._id)}
                      >
                        <FiCheck className="size-3.5 shrink-0" />
                        <span>{t("notification.markRead")}</span>
                      </AppButton>
                    )}

                    {n.status !== "resolved" && (
                      <AppButton
                        size="sm"
                        variant="ghost"
                        className="h-8 flex-1 justify-center sm:flex-initial"
                        onClick={() => onResolve(n._id)}
                      >
                        <FiCheckSquare className="size-3.5 shrink-0" />
                        <span>{t("notification.resolve")}</span>
                      </AppButton>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <TablePagination meta={data.meta} onPage={setPage} />
    </div>
  );
}
