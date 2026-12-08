"use client";

import {
  FiAlertTriangle,
  FiCamera,
  FiCheckCircle,
  FiClock,
  FiCpu,
  FiFileText,
  FiRefreshCw,
  FiX,
} from "react-icons/fi";
import AppButton from "@/components/shared/app-button/AppButton";
import { useT } from "@/i18n/LocaleProvider";
import { cn } from "@/lib/utils";
import type {
  AiErrorCategory,
  AiOperationType,
  AiProcessingStage,
  AiProcessingState,
} from "@/hooks/useAiProcessing";

function ContextualAiVisual({
  operationType,
  isCompleted,
  isError,
}: {
  operationType: AiOperationType;
  isCompleted: boolean;
  isError: boolean;
}) {
  if (isCompleted) {
    return (
      <div className="relative mx-auto flex size-16 items-center justify-center rounded-2xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-600 shadow-sm dark:text-emerald-400">
        <FiCheckCircle className="size-8" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="relative mx-auto flex size-16 items-center justify-center rounded-2xl border border-destructive/40 bg-destructive/15 text-destructive shadow-sm">
        <FiAlertTriangle className="size-8" />
      </div>
    );
  }

  const Icon =
    operationType === "prescription"
      ? FiFileText
      : operationType === "purchase_ocr"
        ? FiFileText
        : operationType === "medicine_image"
          ? FiCamera
          : FiCpu;

  return (
    <div
      data-testid={`ai-visual-${operationType}`}
      className="relative mx-auto flex size-20 items-center justify-center overflow-hidden rounded-2xl border border-main-color/40 bg-linear-to-br from-main-color/15 via-emerald-500/10 to-sky-500/15 shadow-md"
    >
      {/* Corner scanner reticle brackets */}
      <span className="pointer-events-none absolute start-2 top-2 size-3 rounded-ts border-s-2 border-t-2 border-main-color" />
      <span className="pointer-events-none absolute end-2 top-2 size-3 rounded-te border-e-2 border-t-2 border-main-color" />
      <span className="pointer-events-none absolute bottom-2 start-2 size-3 rounded-bs border-b-2 border-s-2 border-main-color" />
      <span className="pointer-events-none absolute bottom-2 end-2 size-3 rounded-be border-b-2 border-e-2 border-main-color" />

      {/* Subtle animated scanning beam */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-2 top-1/2 h-0.5 -translate-y-1/2 animate-pulse bg-linear-to-r from-transparent via-main-color to-transparent shadow-[0_0_12px_var(--color-main-color)]"
      />

      <Icon className="relative z-10 size-8 animate-pulse text-main-color" />
    </div>
  );
}

function getCategoryHintKey(category: AiErrorCategory | null): string | null {
  switch (category) {
    case "timeout":
      return "ai.errHintTimeout";
    case "rate_limit":
      return "ai.errHintRateLimit";
    case "unsupported_file":
      return "ai.errHintUnsupportedFile";
    case "validation":
      return "ai.errHintValidation";
    case "network":
      return "ai.errHintNetwork";
    case "temporary":
      return "ai.errHintTemporary";
    default:
      return null;
  }
}

export default function AIProcessingOverlay({
  operationType,
  title,
  description,
  state,
  stages,
  mode = "panel",
  cancellable = false,
  onRetry,
  onCancel,
  onDismiss,
  className,
}: {
  operationType: AiOperationType;
  title: string;
  description?: string;
  state: AiProcessingState;
  stages: AiProcessingStage[];
  mode?: "panel" | "overlay";
  cancellable?: boolean;
  onRetry?: () => void;
  onCancel?: () => void;
  onDismiss?: () => void;
  className?: string;
}) {
  const { t } = useT();

  if (state.status === "idle" || state.status === "cancelled") {
    return null;
  }

  const isCompleted = state.status === "completed";
  const isFailed = state.status === "failed";
  const isTimedOut = state.status === "timed_out";
  const isError = isFailed || isTimedOut;
  const hasRealProgress =
    state.progressPct !== null && Number.isFinite(state.progressPct);
  const categoryHintKey = isError
    ? getCategoryHintKey(state.errorCategory)
    : null;

  const content = (
    <div
      role="status"
      aria-live="polite"
      data-testid="ai-processing-overlay"
      data-ai-status={state.status}
      className={cn(
        "relative overflow-hidden rounded-2xl border border-main-color/30 bg-card/95 p-5 shadow-lg backdrop-blur-sm sm:p-6",
        isError && "border-destructive/40",
        isCompleted && "border-emerald-500/40",
        className,
      )}
    >
      {/* Subtle brand top accent gradient */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-1 bg-linear-to-r",
          isError
            ? "from-destructive/70 via-amber-500/70 to-destructive/70"
            : isCompleted
              ? "from-emerald-500 via-teal-400 to-emerald-500"
              : "from-main-color via-emerald-400 to-sky-500",
        )}
      />

      <div className="mx-auto max-w-lg space-y-4 text-center">
        <ContextualAiVisual
          operationType={operationType}
          isCompleted={isCompleted}
          isError={isError}
        />

        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-main-color/25 bg-main-color/10 px-3 py-0.5 text-[11px] font-bold text-main-color">
            <FiCpu className="size-3" />
            <span>{t("ai.badgeLabel")}</span>
          </div>
          <h3 className="text-base font-bold text-foreground">{title}</h3>
          {description && !isError && (
            <p className="text-xs text-muted-foreground">{description}</p>
          )}
        </div>

        {/* Active Processing Progress (Honest: Real % ONLY if provided, otherwise Indeterminate) */}
        {state.isActive && (
          <div className="space-y-3 text-start">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">
                  {t(
                    stages[state.stageIndex]?.labelKey ||
                      "ai.generic.stageProcess",
                  )}
                </span>
                <span className="num inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                  {hasRealProgress ? (
                    <strong data-testid="ai-real-progress">
                      {state.progressPct}%
                    </strong>
                  ) : (
                    <>
                      <FiClock className="size-3" />
                      <span>{state.elapsedSeconds}s</span>
                    </>
                  )}
                </span>
              </div>

              <div
                className="h-2 w-full overflow-hidden rounded-full bg-muted"
                aria-label={t("ai.progressLabel")}
              >
                {hasRealProgress ? (
                  <div
                    className="h-full rounded-full bg-linear-to-r from-main-color to-emerald-500 transition-all duration-300"
                    style={{ width: `${state.progressPct}%` }}
                  />
                ) : (
                  <div
                    data-testid="ai-indeterminate-bar"
                    className="h-full w-2/5 animate-pulse rounded-full bg-linear-to-r from-main-color via-emerald-400 to-sky-500"
                  />
                )}
              </div>
            </div>

            {/* Stage Stepper */}
            <ol className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {stages.map((st, idx) => {
                const isDone = idx < state.stageIndex;
                const isCurrent = idx === state.stageIndex;
                return (
                  <li
                    key={st.key}
                    className={cn(
                      "flex items-center gap-2 rounded-xl border px-3 py-2 text-xs transition",
                      isCurrent
                        ? "border-main-color/40 bg-main-color/10 font-semibold text-foreground"
                        : isDone
                          ? "border-emerald-500/25 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300"
                          : "border-border/60 bg-muted/20 text-muted-foreground",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-4 shrink-0 items-center justify-center rounded-full text-[10px]",
                        isCurrent
                          ? "animate-pulse bg-main-color text-white"
                          : isDone
                            ? "bg-emerald-600 text-white"
                            : "bg-muted text-muted-foreground",
                      )}
                    >
                      {isDone ? "✓" : idx + 1}
                    </span>
                    <span className="truncate">{t(st.labelKey)}</span>
                  </li>
                );
              })}
            </ol>

            <p className="text-center text-[11px] text-muted-foreground">
              {t("ai.pleaseWaitHint")}
            </p>
          </div>
        )}

        {/* Completed State */}
        {isCompleted && (
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            {t("ai.completedReviewHint")}
          </p>
        )}

        {/* Error / Timeout State */}
        {isError && (
          <div className="space-y-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3.5 text-start text-xs">
            <div className="font-bold text-destructive">
              {isTimedOut ? t("ai.timedOutTitle") : t("ai.failedTitle")}
            </div>
            {state.errorMessage && (
              <p className="text-foreground">{state.errorMessage}</p>
            )}
            {categoryHintKey && (
              <p className="text-muted-foreground">{t(categoryHintKey)}</p>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {state.isActive && cancellable && onCancel && (
            <AppButton
              type="button"
              size="sm"
              variant="outline"
              onClick={onCancel}
            >
              <FiX className="size-3.5" />
              {t("app.cancel")}
            </AppButton>
          )}
          {isError && state.canRetry && onRetry && (
            <AppButton type="button" size="sm" onClick={onRetry}>
              <FiRefreshCw className="size-3.5" />
              {t("app.retry")}
            </AppButton>
          )}
          {isError && onDismiss && (
            <AppButton
              type="button"
              size="sm"
              variant="outline"
              onClick={onDismiss}
            >
              {t("app.close")}
            </AppButton>
          )}
        </div>
      </div>
    </div>
  );

  if (mode === "overlay") {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
        <div className="w-full max-w-xl">{content}</div>
      </div>
    );
  }

  return content;
}
