"use client";

import {
  FiAlertTriangle,
  FiClock,
  FiFileText,
  FiRefreshCw,
  FiRotateCcw,
  FiTrash2,
  FiX,
} from "react-icons/fi";
import AppButton from "@/components/shared/app-button/AppButton";
import { useT } from "@/i18n/LocaleProvider";
import { formatDateTime } from "@/lib/format";
import type { AutoSaveDraftController } from "@/hooks/useAutoSaveDraft";

export default function DraftRecoveryBanner<T>({
  draft,
  className = "",
}: {
  draft: AutoSaveDraftController<T>;
  className?: string;
}) {
  const { t, locale } = useT();

  if (draft.conflictDraft) {
    return (
      <div
        role="alert"
        data-testid="draft-conflict-banner"
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs ${className}`}
      >
        <div className="flex items-start gap-2.5">
          <FiAlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <div className="font-bold text-foreground">
              {t("draft.conflictTitle")}
            </div>
            <p className="text-muted-foreground">
              {t("draft.conflictDesc", {
                time: formatDateTime(
                  new Date(draft.conflictDraft.updatedAt).toISOString(),
                  locale,
                ),
              })}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AppButton
            type="button"
            size="sm"
            onClick={draft.resolveConflictLoadLatest}
          >
            <FiRefreshCw className="size-3.5" />
            {t("draft.loadLatest")}
          </AppButton>
          <AppButton
            type="button"
            size="sm"
            variant="outline"
            onClick={draft.resolveConflictKeepMine}
          >
            {t("draft.keepMine")}
          </AppButton>
        </div>
      </div>
    );
  }

  if (draft.pendingDraft) {
    return (
      <div
        role="status"
        data-testid="draft-recovery-banner"
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-main-color/35 bg-main-color/8 p-3.5 text-xs shadow-xs ${className}`}
      >
        <div className="flex items-start gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-main-color/15 text-main-color">
            <FiFileText className="size-4" />
          </span>
          <div>
            <div className="font-bold text-foreground">
              {t("draft.foundTitle")}
            </div>
            <p className="text-muted-foreground">
              {t("draft.foundSubtitle", {
                time: formatDateTime(
                  new Date(draft.pendingDraft.updatedAt).toISOString(),
                  locale,
                ),
              })}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AppButton
            type="button"
            size="sm"
            data-testid="draft-restore-btn"
            onClick={draft.restoreDraft}
          >
            <FiRotateCcw className="size-3.5" />
            {t("draft.restoreBtn")}
          </AppButton>
          <AppButton
            type="button"
            size="sm"
            variant="outline"
            data-testid="draft-start-new-btn"
            onClick={draft.startNew}
          >
            {t("draft.startNewBtn")}
          </AppButton>
          <AppButton
            type="button"
            size="sm"
            variant="ghost"
            data-testid="draft-discard-btn"
            onClick={draft.discardDraft}
          >
            <FiTrash2 className="size-3.5" />
            {t("draft.discardBtn")}
          </AppButton>
        </div>
      </div>
    );
  }

  if (draft.expiredAt) {
    return (
      <div
        role="status"
        data-testid="draft-expired-banner"
        className={`flex items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 px-3.5 py-2 text-xs text-muted-foreground ${className}`}
      >
        <div className="flex items-center gap-2">
          <FiClock className="size-3.5 shrink-0" />
          <span>{t("draft.expiredNotice")}</span>
        </div>
        <button
          type="button"
          onClick={draft.dismissExpiredNotice}
          className="cursor-pointer rounded p-1 hover:bg-muted"
          aria-label={t("app.dismiss")}
        >
          <FiX className="size-3.5" />
        </button>
      </div>
    );
  }

  return null;
}
