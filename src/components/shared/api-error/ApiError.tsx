"use client";

import { FiAlertCircle, FiServer, FiWifiOff } from "react-icons/fi";
import { useRouter } from "next/navigation";
import AppButton from "../app-button/AppButton";
import { useNetworkStatus } from "@/components/network/NetworkStatusProvider";
import { classifyHttpError, type HttpErrorShape } from "@/services/utils/httpError";
import { useT } from "@/i18n/LocaleProvider";

/** Error state shown by a page when its initial API call failed. */
export default function ApiError({
  error,
}: {
  error?: Pick<HttpErrorShape, "message" | "status" | "kind">;
}) {
  const { t } = useT();
  const router = useRouter();
  const { isOffline, status: connStatus, retryNow } = useNetworkStatus();

  const errKind = error ? classifyHttpError(error) : null;
  const showOffline = isOffline || connStatus === "offline";
  const showBackendDown =
    !showOffline &&
    (connStatus === "backend_unavailable" || errKind === "network");

  const handleRetry = async () => {
    if (showOffline || showBackendDown) {
      await retryNow();
    }
    router.refresh();
  };

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 p-16 text-center">
      <span
        className={`flex size-16 items-center justify-center rounded-full text-3xl ${
          showOffline || showBackendDown
            ? "bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300"
            : "bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-300"
        }`}
      >
        {showOffline ? (
          <FiWifiOff />
        ) : showBackendDown ? (
          <FiServer />
        ) : (
          <FiAlertCircle />
        )}
      </span>
      <h2 className="text-xl font-bold text-foreground">
        {showOffline ? t("network.offlinePageTitle") : t("error.title")}
      </h2>
      <p className="text-sm text-muted-foreground">
        {showOffline
          ? t("network.offlinePageDesc")
          : showBackendDown
            ? t("network.backendUnavailable")
            : error?.status === 403
              ? t("error.forbidden")
              : (error?.message ?? t("error.generic"))}
      </p>
      <AppButton
        onClick={() => void handleRetry()}
        className="bg-main-color text-white hover:bg-main-color/90"
      >
        {t("error.retry")}
      </AppButton>
    </div>
  );
}
