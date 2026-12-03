"use client";

import { FiAlertTriangle, FiRefreshCw, FiWifiOff } from "react-icons/fi";
import { useNetworkStatus } from "@/components/network/NetworkStatusProvider";
import { useT } from "@/i18n/LocaleProvider";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useT();
  const { isOffline, retryNow } = useNetworkStatus();
  const looksOffline =
    isOffline ||
    (typeof navigator !== "undefined" && navigator.onLine === false) ||
    /failed to fetch|networkerror|load failed/i.test(error?.message ?? "");

  const handleRetry = async () => {
    if (looksOffline) {
      await retryNow();
    }
    reset();
  };

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <span
        className={`flex size-14 items-center justify-center rounded-2xl ${
          looksOffline
            ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
            : "bg-destructive/10 text-destructive"
        }`}
      >
        {looksOffline ? (
          <FiWifiOff className="size-7" />
        ) : (
          <FiAlertTriangle className="size-7" />
        )}
      </span>
      <h1 className="text-xl font-bold">
        {looksOffline ? t("network.offlinePageTitle") : t("app.errorTitle")}
      </h1>
      <p className="max-w-md text-sm text-muted-foreground">
        {looksOffline ? t("network.offlinePageDesc") : t("app.errorDesc")}
      </p>
      <button
        type="button"
        onClick={() => void handleRetry()}
        className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-main-color px-5 py-2.5 text-sm font-semibold text-white hover:bg-main-color/90"
      >
        <FiRefreshCw className="size-4" />
        {t("app.retry")}
      </button>
    </div>
  );
}
