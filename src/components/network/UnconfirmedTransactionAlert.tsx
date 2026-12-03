"use client";

import { FiAlertTriangle, FiRefreshCw } from "react-icons/fi";
import AppButton from "@/components/shared/app-button/AppButton";
import { useT } from "@/i18n/LocaleProvider";
import { useNetworkStatus } from "./NetworkStatusProvider";

export default function UnconfirmedTransactionAlert({
  verifying,
  onVerify,
  onDismiss,
}: {
  verifying: boolean;
  onVerify?: () => void;
  onDismiss?: () => void;
}) {
  const { t } = useT();
  const { isOffline } = useNetworkStatus();

  return (
    <div
      role="alert"
      data-testid="unconfirmed-transaction-alert"
      className="space-y-2.5 rounded-xl border border-amber-500/50 bg-amber-500/10 p-3.5 text-xs text-amber-950 dark:text-amber-100"
    >
      <div className="flex items-start gap-2.5">
        <FiAlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <div className="space-y-1">
          <div className="font-bold">{t("network.txUnconfirmedTitle")}</div>
          <p className="leading-relaxed opacity-90">
            {t("network.txUnconfirmedDesc")}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        {onVerify && (
          <AppButton
            type="button"
            size="sm"
            loading={verifying}
            disabled={isOffline || verifying}
            onClick={onVerify}
          >
            <FiRefreshCw className="size-3.5" />
            {verifying
              ? t("network.txVerifying")
              : isOffline
                ? t("network.txOfflineWait")
                : t("network.txVerifyBtn")}
          </AppButton>
        )}
        {onDismiss && (
          <AppButton
            type="button"
            size="sm"
            variant="outline"
            onClick={onDismiss}
          >
            {t("network.txDismissWarning")}
          </AppButton>
        )}
      </div>
    </div>
  );
}
