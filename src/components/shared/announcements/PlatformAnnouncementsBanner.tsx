"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FiAlertCircle, FiArrowUpRight, FiBell, FiX } from "react-icons/fi";
import { useT } from "@/i18n/LocaleProvider";
import {
  dismissAnnouncementAction,
  getActiveAnnouncementsAction,
  markAnnouncementReadAction,
} from "@/services/actions/announcements.action";
import type { ActiveAnnouncement } from "@/services/announcements/announcements.repo";

export default function PlatformAnnouncementsBanner() {
  const { t, locale } = useT();
  const isAr = locale === "ar";
  const [items, setItems] = useState<ActiveAnnouncement[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await getActiveAnnouncementsAction();
        if (!cancelled && res.ok && Array.isArray(res.data?.data)) {
          setItems(res.data.data);
        }
      } catch {
        // Non-blocking fallback
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!items.length) return null;

  const handleDismiss = async (a: ActiveAnnouncement) => {
    if (!a.canDismiss) return;
    setItems((prev) => prev.filter((x) => x._id !== a._id));
    await dismissAnnouncementAction(a._id);
  };

  const handleRead = async (a: ActiveAnnouncement) => {
    if (!a.isRead) {
      setItems((prev) =>
        prev.map((x) => (x._id === a._id ? { ...x, isRead: true } : x)),
      );
      await markAnnouncementReadAction(a._id);
    }
  };

  return (
    <div data-testid="platform-announcements-banner" className="space-y-2.5">
      {items.slice(0, 3).map((a) => {
        const title = (isAr ? a.titleAr : a.title) || a.title;
        const body = (isAr ? a.bodyAr : a.body) || a.body;
        const actionLabel =
          (isAr ? a.actionLabelAr : a.actionLabel) ||
          a.actionLabel ||
          t("announcements.learnMore");

        const toneCls =
          a.priority === "critical"
            ? "border-destructive/40 bg-destructive/10"
            : a.priority === "important"
              ? "border-amber-500/40 bg-amber-500/10"
              : "border-main-color/30 bg-main-color/5";

        return (
          <div
            key={a._id}
            onClick={() => void handleRead(a)}
            className={`flex flex-wrap items-start justify-between gap-3 rounded-2xl border p-4 text-xs shadow-xs ${toneCls}`}
          >
            <div className="flex items-start gap-2.5">
              {a.priority === "critical" ? (
                <FiAlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
              ) : (
                <FiBell className="mt-0.5 size-4 shrink-0 text-main-color" />
              )}
              <div className="space-y-1">
                <div className="font-bold text-foreground">{title}</div>
                <p className="text-muted-foreground">{body}</p>
                {a.actionUrl && (
                  <Link
                    href={a.actionUrl}
                    className="inline-flex items-center gap-1 pt-0.5 font-semibold text-main-color hover:underline"
                  >
                    {actionLabel}
                    <FiArrowUpRight className="size-3.5" />
                  </Link>
                )}
              </div>
            </div>
            {a.canDismiss && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void handleDismiss(a);
                }}
                className="cursor-pointer rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label={t("app.dismiss")}
              >
                <FiX className="size-4" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
