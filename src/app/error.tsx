"use client";

import { FiAlertTriangle, FiRefreshCw } from "react-icons/fi";
import { useT } from "@/i18n/LocaleProvider";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useT();
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <FiAlertTriangle className="size-7" />
      </span>
      <h1 className="text-xl font-bold">{t("app.errorTitle")}</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        {t("app.errorDesc")}
      </p>
      <button
        type="button"
        onClick={reset}
        className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-main-color px-5 py-2.5 text-sm font-semibold text-white hover:bg-main-color/90"
      >
        <FiRefreshCw className="size-4" />
        {t("app.retry")}
      </button>
    </div>
  );
}
