"use client";

import { FiClock, FiRefreshCw, FiWifiOff } from "react-icons/fi";
import { useT } from "@/i18n/LocaleProvider";

/**
 * Subtle status indicator displayed when showing cached data while offline or
 * revalidating stale data in the background, paired with an optional manual Refresh button.
 */
export default function CachedDataNotice({
  isOfflineData,
  isRefreshing,
  onRefresh,
  showRefreshButton = false,
}: {
  isOfflineData?: boolean;
  isRefreshing?: boolean;
  onRefresh?: () => void;
  showRefreshButton?: boolean;
}) {
  const { t } = useT();

  if (!isOfflineData && !isRefreshing && !showRefreshButton) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      {isOfflineData && (
        <span
          role="status"
          data-testid="offline-cached-notice"
          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 font-semibold text-amber-800 dark:text-amber-300"
        >
          <FiWifiOff className="size-3.5 shrink-0" />
          {t("cache.offlineStaleNotice")}
        </span>
      )}
      {!isOfflineData && isRefreshing && (
        <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-muted/50 px-2.5 py-1 font-medium text-muted-foreground">
          <FiClock className="size-3.5 animate-pulse" />
          {t("cache.refreshingBackground")}
        </span>
      )}
      {showRefreshButton && onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing || isOfflineData}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-input bg-background px-2.5 py-1 font-semibold text-foreground transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
        >
          <FiRefreshCw
            className={`size-3.5 ${isRefreshing ? "animate-spin" : ""}`}
          />
          {t("app.refresh")}
        </button>
      )}
    </div>
  );
}
