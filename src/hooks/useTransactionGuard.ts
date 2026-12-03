"use client";

import { useCallback, useState } from "react";
import { useT } from "@/i18n/LocaleProvider";
import { verifyTransactionStatusAction } from "@/services/actions/transactions.action";
import type {
  TransactionStatusResult,
  TransactionStatusType,
} from "@/services/transactions/verifyTransactionStatus.service";
import { notify } from "@/services/utils/helpers/alerts";
import { safeAction } from "@/services/utils/safeAction";

/**
 * Coordinates safe recovery when a financial/stock submission loses connectivity
 * before the server response arrives.
 * - Never auto-retries mutations.
 * - Preserves the draft's `idempotencyKey` until verified.
 * - Queries read-only `GET /transactions/status` on user click to prevent duplicates.
 */
export function useTransactionGuard(type: TransactionStatusType) {
  const { t } = useT();
  const [unconfirmedKey, setUnconfirmedKey] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const markUnconfirmed = useCallback((idempotencyKey: string) => {
    setUnconfirmedKey(idempotencyKey);
  }, []);

  const clearUnconfirmed = useCallback(() => {
    setUnconfirmedKey(null);
  }, []);

  const verify = useCallback(
    async (handlers: {
      onAlreadyCompleted: (result: TransactionStatusResult) => void;
      onNotRecorded?: () => void;
    }) => {
      if (!unconfirmedKey || verifying) return;
      setVerifying(true);
      try {
        const res = await safeAction(() =>
          verifyTransactionStatusAction({
            type,
            idempotencyKey: unconfirmedKey,
          }),
        );
        if (!res.ok) {
          notify.apiError(res.error);
          return;
        }
        const status = res.data.data;
        if (status.exists) {
          setUnconfirmedKey(null);
          notify.success(
            status.referenceNumber
              ? t("network.txAlreadyCompleted", { ref: status.referenceNumber })
              : t("network.txAlreadyCompletedNoRef"),
          );
          handlers.onAlreadyCompleted(status);
        } else {
          setUnconfirmedKey(null);
          notify.info(t("network.txNotRecorded"));
          handlers.onNotRecorded?.();
        }
      } finally {
        setVerifying(false);
      }
    },
    [t, type, unconfirmedKey, verifying],
  );

  return {
    isUnconfirmed: Boolean(unconfirmedKey),
    unconfirmedKey,
    verifying,
    markUnconfirmed,
    clearUnconfirmed,
    verify,
  };
}
