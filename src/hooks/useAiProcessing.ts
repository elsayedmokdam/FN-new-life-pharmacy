"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type AiOperationType =
  | "prescription"
  | "purchase_ocr"
  | "medicine_image"
  | "generic";

export type AiProcessingStatus =
  | "idle"
  | "preparing"
  | "uploading"
  | "processing"
  | "analyzing"
  | "extracting"
  | "completed"
  | "failed"
  | "cancelled"
  | "timed_out";

export type AiErrorCategory =
  | "temporary"
  | "rate_limit"
  | "validation"
  | "unsupported_file"
  | "timeout"
  | "network"
  | "unknown";

export interface AiProcessingStage {
  key: string;
  labelKey: string;
  status: AiProcessingStatus;
}

export const AI_OPERATION_STAGES: Record<AiOperationType, AiProcessingStage[]> = {
  prescription: [
    { key: "prepare", labelKey: "ai.rx.stagePrepare", status: "preparing" },
    { key: "upload", labelKey: "ai.rx.stageUpload", status: "uploading" },
    { key: "analyze", labelKey: "ai.rx.stageAnalyze", status: "analyzing" },
    { key: "extract", labelKey: "ai.rx.stageExtract", status: "extracting" },
  ],
  purchase_ocr: [
    { key: "prepare", labelKey: "ai.ocr.stagePrepare", status: "preparing" },
    { key: "upload", labelKey: "ai.ocr.stageUpload", status: "uploading" },
    { key: "analyze", labelKey: "ai.ocr.stageAnalyze", status: "analyzing" },
    { key: "extract", labelKey: "ai.ocr.stageExtract", status: "extracting" },
  ],
  medicine_image: [
    { key: "prepare", labelKey: "ai.img.stagePrepare", status: "preparing" },
    { key: "upload", labelKey: "ai.img.stageUpload", status: "uploading" },
    { key: "analyze", labelKey: "ai.img.stageAnalyze", status: "analyzing" },
    { key: "extract", labelKey: "ai.img.stageExtract", status: "extracting" },
  ],
  generic: [
    { key: "prepare", labelKey: "ai.generic.stagePrepare", status: "preparing" },
    { key: "process", labelKey: "ai.generic.stageProcess", status: "processing" },
    { key: "extract", labelKey: "ai.generic.stageExtract", status: "extracting" },
  ],
};

export function classifyAiError(err: {
  status?: number;
  message?: string;
  code?: string;
}): { category: AiErrorCategory; isTimeout: boolean; canRetry: boolean } {
  const status = err?.status ?? 0;
  const msg = String(err?.message ?? "").toLowerCase();
  const code = String(err?.code ?? "").toLowerCase();

  if (
    status === 408 ||
    status === 504 ||
    code.includes("timeout") ||
    msg.includes("timed out") ||
    msg.includes("timeout")
  ) {
    return { category: "timeout", isTimeout: true, canRetry: true };
  }
  if (status === 429 || msg.includes("rate limit") || msg.includes("quota")) {
    return { category: "rate_limit", isTimeout: false, canRetry: true };
  }
  if (
    status === 415 ||
    status === 413 ||
    msg.includes("unsupported") ||
    msg.includes("file format") ||
    msg.includes("too large") ||
    msg.includes("mime")
  ) {
    return { category: "unsupported_file", isTimeout: false, canRetry: false };
  }
  if (status === 400 || status === 422) {
    return { category: "validation", isTimeout: false, canRetry: false };
  }
  if (
    status === 0 ||
    msg.includes("network") ||
    msg.includes("fetch failed") ||
    msg.includes("offline")
  ) {
    return { category: "network", isTimeout: false, canRetry: true };
  }
  if (status >= 500) {
    return { category: "temporary", isTimeout: false, canRetry: true };
  }
  return { category: "unknown", isTimeout: false, canRetry: true };
}

export interface AiProcessingState {
  status: AiProcessingStatus;
  stageIndex: number;
  /** Strictly null unless caller passes real measured progress (0..100). NEVER faked. */
  progressPct: number | null;
  elapsedSeconds: number;
  errorMessage: string | null;
  errorCategory: AiErrorCategory | null;
  canRetry: boolean;
  isActive: boolean;
}

const ACTIVE_STATUSES = new Set<AiProcessingStatus>([
  "preparing",
  "uploading",
  "processing",
  "analyzing",
  "extracting",
]);

/**
 * Reusable, race-safe AI processing state controller.
 * - Prevents duplicate concurrent runs
 * - Guards against stale async updates after unmount or cancellation
 * - Never fabricates progress percentages (indeterminate unless caller supplies real progress)
 */
export function useAiProcessing(operationType: AiOperationType) {
  const stages = AI_OPERATION_STAGES[operationType];
  const [status, setStatus] = useState<AiProcessingStatus>("idle");
  const [stageIndex, setStageIndex] = useState(0);
  const [progressPct, setProgressPct] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCategory, setErrorCategory] = useState<AiErrorCategory | null>(
    null,
  );
  const [canRetry, setCanRetry] = useState(false);

  const mountedRef = useRef(true);
  const runIdRef = useRef(0);
  const activeRunIdRef = useRef<number | null>(null);
  const stageTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const elapsedTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    for (const timer of stageTimersRef.current) clearTimeout(timer);
    stageTimersRef.current = [];
    if (elapsedTimerRef.current) {
      clearInterval(elapsedTimerRef.current);
      elapsedTimerRef.current = null;
    }
    if (successTimerRef.current) {
      clearTimeout(successTimerRef.current);
      successTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      activeRunIdRef.current = null;
      clearTimers();
    };
  }, [clearTimers]);

  const isCurrentRun = useCallback(
    (runId: number) => mountedRef.current && activeRunIdRef.current === runId,
    [],
  );

  const start = useCallback((): number | null => {
    if (activeRunIdRef.current !== null) return null; // Prevent duplicate submissions
    clearTimers();
    const runId = ++runIdRef.current;
    activeRunIdRef.current = runId;

    setStatus("preparing");
    setStageIndex(0);
    setProgressPct(null);
    setElapsedSeconds(0);
    setErrorMessage(null);
    setErrorCategory(null);
    setCanRetry(false);

    const startedAt = Date.now();
    elapsedTimerRef.current = setInterval(() => {
      if (!mountedRef.current || activeRunIdRef.current !== runId) return;
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);

    return runId;
  }, [clearTimers]);

  /**
   * Transitions to the server request phase (`uploading` -> subtle visual stage cues
   * through `analyzing` / `extracting` while waiting for synchronous backend response).
   * Never sets a fake percentage; progress remains indeterminate unless `setRealProgress` is called.
   */
  const enterServerPhase = useCallback(
    (runId: number) => {
      if (!isCurrentRun(runId)) return;
      const uploadIdx = Math.min(1, stages.length - 1);
      setStageIndex(uploadIdx);
      setStatus(stages[uploadIdx]?.status ?? "uploading");

      if (stages.length > 2) {
        const t1 = setTimeout(() => {
          if (!isCurrentRun(runId)) return;
          setStageIndex(2);
          setStatus(stages[2]?.status ?? "analyzing");
        }, 1600);
        stageTimersRef.current.push(t1);
      }
      if (stages.length > 3) {
        const t2 = setTimeout(() => {
          if (!isCurrentRun(runId)) return;
          setStageIndex(3);
          setStatus(stages[3]?.status ?? "extracting");
        }, 4200);
        stageTimersRef.current.push(t2);
      }
    },
    [isCurrentRun, stages],
  );

  const setRealProgress = useCallback(
    (runId: number, pct: number | null) => {
      if (!isCurrentRun(runId)) return;
      if (pct === null) {
        setProgressPct(null);
        return;
      }
      const clamped = Math.max(0, Math.min(100, Math.round(pct)));
      setProgressPct(clamped);
    },
    [isCurrentRun],
  );

  const complete = useCallback(
    (runId: number, { autoResetMs = 700 }: { autoResetMs?: number } = {}) => {
      if (!isCurrentRun(runId)) return false;
      clearTimers();
      activeRunIdRef.current = null;
      setStageIndex(stages.length - 1);
      setStatus("completed");
      if (autoResetMs > 0) {
        successTimerRef.current = setTimeout(() => {
          if (mountedRef.current && activeRunIdRef.current === null) {
            setStatus("idle");
          }
        }, autoResetMs);
      }
      return true;
    },
    [clearTimers, isCurrentRun, stages.length],
  );

  const fail = useCallback(
    (
      runId: number,
      err: { status?: number; message?: string; code?: string },
      fallbackMessage: string,
    ) => {
      if (!isCurrentRun(runId)) return false;
      clearTimers();
      activeRunIdRef.current = null;
      const classified = classifyAiError(err);
      setErrorMessage(err?.message || fallbackMessage);
      setErrorCategory(classified.category);
      setCanRetry(classified.canRetry);
      setStatus(classified.isTimeout ? "timed_out" : "failed");
      return true;
    },
    [clearTimers, isCurrentRun],
  );

  const cancel = useCallback(() => {
    clearTimers();
    activeRunIdRef.current = null;
    setStatus("cancelled");
    setProgressPct(null);
  }, [clearTimers]);

  const reset = useCallback(() => {
    clearTimers();
    activeRunIdRef.current = null;
    setStatus("idle");
    setStageIndex(0);
    setProgressPct(null);
    setElapsedSeconds(0);
    setErrorMessage(null);
    setErrorCategory(null);
    setCanRetry(false);
  }, [clearTimers]);

  const isActive = ACTIVE_STATUSES.has(status);

  return {
    state: {
      status,
      stageIndex,
      progressPct,
      elapsedSeconds,
      errorMessage,
      errorCategory,
      canRetry,
      isActive,
    } as AiProcessingState,
    stages,
    start,
    enterServerPhase,
    setRealProgress,
    complete,
    fail,
    cancel,
    reset,
    isCurrentRun,
  };
}
