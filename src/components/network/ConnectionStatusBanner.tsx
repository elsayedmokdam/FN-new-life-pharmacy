"use client";

import {
  FiAlertTriangle,
  FiRefreshCw,
  FiServer,
  FiWifiOff,
} from "react-icons/fi";
import { useT } from "@/i18n/LocaleProvider";
import type { ConnectionStatus } from "@/lib/networkMonitor";

export default function ConnectionStatusBanner({
  status,
  checking,
  onRetry,
}: {
  status: ConnectionStatus;
  checking: boolean;
  onRetry: () => void;
}) {
  const { t } = useT();

  if (status === "online") return null;

  const isOffline = status === "offline";
  const isBackendDown = status === "backend_unavailable";

  const message = isOffline
    ? t("network.offline")
    : isBackendDown
      ? t("network.backendUnavailable")
      : t("network.unstable");

  const Icon = isOffline
    ? FiWifiOff
    : isBackendDown
      ? FiServer
      : FiAlertTriangle;

  const containerStyle = isOffline
    ? "border-rose-500/40 bg-zinc-900 text-zinc-50 dark:bg-zinc-950 dark:border-rose-500/50"
    : isBackendDown
      ? "border-orange-500/40 bg-orange-950/95 text-orange-50 dark:bg-orange-950"
      : "border-amber-500/40 bg-amber-950/95 text-amber-50 dark:bg-amber-950";

  const iconStyle = isOffline
    ? "bg-rose-500/20 text-rose-300"
    : isBackendDown
      ? "bg-orange-500/20 text-orange-300"
      : "bg-amber-500/20 text-amber-300";

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="connection-status-banner"
      data-connection-status={status}
      className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4 print:hidden"
    >
      <div
        className={`pointer-events-auto flex max-w-xl items-center gap-3 rounded-2xl border px-4 py-2.5 text-xs font-semibold shadow-xl backdrop-blur-md transition-all sm:text-sm ${containerStyle}`}
      >
        <span
          className={`flex size-8 shrink-0 items-center justify-center rounded-xl ${iconStyle}`}
        >
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="leading-snug">{message}</p>
          {checking && (
            <p className="mt-0.5 text-[11px] opacity-75">
              {t("network.checking")}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onRetry}
          disabled={checking}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <FiRefreshCw
            className={`size-3.5 ${checking ? "animate-spin" : ""}`}
          />
          {t("network.retry")}
        </button>
      </div>
    </div>
  );
}
