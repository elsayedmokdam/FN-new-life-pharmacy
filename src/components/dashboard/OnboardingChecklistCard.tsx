"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  FiArrowRight,
  FiCheckCircle,
  FiChevronDown,
  FiChevronUp,
  FiCompass,
  FiSkipForward,
  FiX,
} from "react-icons/fi";
import AppButton from "@/components/shared/app-button/AppButton";
import { useT } from "@/i18n/LocaleProvider";
import {
  getOnboardingStatusAction,
  updateOnboardingPreferencesAction,
} from "@/services/actions/onboarding.action";
import type { OnboardingStatus } from "@/services/onboarding/onboarding.repo";

export default function OnboardingChecklistCard() {
  const { t } = useT();
  const [status, setStatus] = useState<OnboardingStatus | null>(null);
  const [expanded, setExpanded] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await getOnboardingStatusAction();
        if (!cancelled && res.ok && res.data?.data) {
          setStatus(res.data.data);
        }
      } catch {
        // Non-blocking fallback
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!status || status.isCompleted) return null;

  const handlePrefs = async (payload: {
    welcomeSeen?: boolean;
    dismiss?: boolean;
    resume?: boolean;
    skipStep?: string;
    unskipStep?: string;
  }) => {
    setBusy(true);
    const res = await updateOnboardingPreferencesAction(payload);
    setBusy(false);
    if (res.ok && res.data?.data) {
      setStatus(res.data.data);
    }
  };

  if (status.dismissedAt) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed border-border bg-muted/20 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 text-muted-foreground">
          <FiCompass className="size-4 text-main-color" />
          <span>
            {t("onboarding.resumePrompt", { pct: status.percentComplete })}
          </span>
        </div>
        <AppButton
          size="sm"
          variant="ghost"
          loading={busy}
          onClick={() => handlePrefs({ resume: true })}
        >
          {t("onboarding.resumeBtn")}
        </AppButton>
      </div>
    );
  }

  return (
    <div
      data-testid="onboarding-checklist-card"
      className="rounded-2xl border border-main-color/25 bg-card p-5 shadow-sm space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-main-color/15 text-main-color">
            <FiCompass className="size-5" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-foreground">
              {t("onboarding.title")}
            </h3>
            <p className="text-xs text-muted-foreground">
              {t("onboarding.subtitle", {
                done: status.completedCount,
                total: status.totalCount,
              })}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="num rounded-full bg-main-color/15 px-2.5 py-0.5 text-xs font-bold text-main-color">
            {status.percentComplete}%
          </span>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="cursor-pointer rounded-lg border border-border p-1.5 text-muted-foreground hover:bg-muted"
            aria-label={t("onboarding.toggle")}
          >
            {expanded ? (
              <FiChevronUp className="size-4" />
            ) : (
              <FiChevronDown className="size-4" />
            )}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handlePrefs({ dismiss: true })}
            className="cursor-pointer rounded-lg border border-border p-1.5 text-muted-foreground hover:bg-muted"
            title={t("onboarding.dismiss")}
            aria-label={t("onboarding.dismiss")}
          >
            <FiX className="size-4" />
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-main-color transition-all duration-300"
          style={{ width: `${status.percentComplete}%` }}
        />
      </div>

      {expanded && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {status.steps.map((step) => {
            const done = step.completed;
            const skipped = !done && step.skipped;
            return (
              <div
                key={step.key}
                className={`flex flex-col justify-between gap-2 rounded-xl border p-3 text-xs ${
                  done
                    ? "border-emerald-500/30 bg-emerald-500/5"
                    : skipped
                      ? "border-border bg-muted/30 opacity-75"
                      : "border-border bg-background"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`font-semibold ${
                      done ? "text-emerald-700 dark:text-emerald-300" : "text-foreground"
                    }`}
                  >
                    {t(`onboarding.step_${step.key}`)}
                  </span>
                  {done && (
                    <FiCheckCircle className="size-4 shrink-0 text-emerald-600" />
                  )}
                </div>
                {!done && (
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <Link
                      href={step.href}
                      className="inline-flex items-center gap-1 font-semibold text-main-color hover:underline"
                    >
                      {t("onboarding.goBtn")}
                      <FiArrowRight className="size-3 rtl:rotate-180" />
                    </Link>
                    {!skipped ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handlePrefs({ skipStep: step.key })}
                        className="inline-flex cursor-pointer items-center gap-0.5 text-[11px] text-muted-foreground hover:text-foreground"
                      >
                        <FiSkipForward className="size-3" />
                        {t("onboarding.skip")}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handlePrefs({ unskipStep: step.key })}
                        className="cursor-pointer text-[11px] text-main-color hover:underline"
                      >
                        {t("onboarding.undoSkip")}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
