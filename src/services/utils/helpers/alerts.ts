"use client";

import toast, { ToastOptions } from "react-hot-toast";
import { networkMonitor } from "@/lib/networkMonitor";
import { classifyHttpError, type HttpErrorShape } from "../httpError";

type ToastType = "success" | "error" | "loading" | "custom";

/**
 * Short micro-burst window (ms) that collapses accidental same-tick / React StrictMode
 * double-invocations of the exact same toast while still allowing legitimate consecutive
 * user notifications (e.g., scanning or saving items in sequence).
 */
const MICRO_BURST_MS = 250;
const recentToasts = new Map<string, number>();

function isMicroBurstDuplicate(type: ToastType, message: string): boolean {
  if (type === "loading") return false;
  const normalized = `${type}:${message.trim()}`;
  const now = Date.now();
  const prev = recentToasts.get(normalized);
  if (prev !== undefined && now - prev < MICRO_BURST_MS) {
    return true;
  }
  recentToasts.set(normalized, now);
  if (recentToasts.size > 50) {
    for (const [k, ts] of recentToasts.entries()) {
      if (now - ts >= MICRO_BURST_MS) recentToasts.delete(k);
    }
  }
  return false;
}

/** Internal test helper to clear micro-burst state between unit tests. */
export function __resetNotifyDedupForTests(): void {
  recentToasts.clear();
}

function showToast(type: ToastType, message: string, config?: ToastOptions) {
  if (isMicroBurstDuplicate(type, message)) {
    return undefined;
  }
  switch (type) {
    case "success":
      return toast.success(message, config);
    case "error":
      return toast.error(message, config);
    case "loading":
      return toast.loading(message, config);
    default:
      return toast(message, config);
  }
}

export const notify = {
  success: (message: string): void => {
    showToast("success", message);
  },

  error: (message: string): void => {
    showToast("error", message);
  },

  info: (message: string): void => {
    showToast("custom", message);
  },

  loading: (message: string) => showToast("loading", message),

  /**
   * Shows backend validation `issues` joined by newline if present, else `message`.
   * Coordinates with the centralized `networkMonitor`:
   * - HTTP 4xx, 401/403 (auth), and 5xx server errors ALWAYS display their exact message.
   * - Expected network disconnection / timeout errors notify `networkMonitor` and
   *   suppress generic duplicate toasts (represented instead by the persistent banner),
   *   unless `options.isCriticalMutation` is true and no inline alert is shown.
   */
  apiError: (
    error: Pick<HttpErrorShape, "message" | "issues"> &
      Partial<Pick<HttpErrorShape, "status" | "kind">>,
    options?: { isCriticalMutation?: boolean },
  ): void => {
    const hasStatusOrKind =
      error.status !== undefined || error.kind !== undefined;
    if (hasStatusOrKind) {
      const kind = classifyHttpError({
        status: error.status ?? 500,
        kind: error.kind,
        message: error.message,
      });
      if (kind === "network" || kind === "timeout") {
        networkMonitor.reportRequestFailure(kind);
        if (
          !options?.isCriticalMutation &&
          networkMonitor.shouldSuppressErrorToast(kind)
        ) {
          return;
        }
      }
    }
    showToast(
      "error",
      error.issues?.length ? error.issues.join("\n") : error.message,
    );
  },
};

export function notifyPromise<T>(
  promise: Promise<T>,
  messages: {
    loading?: string;
    success: string;
    error: string;
  } = {
    loading: "Loading...",
    success: "Operation successful!",
    error: "Operation failed!",
  },
) {
  const toastId = notify.loading(messages.loading || "Loading...");
  return promise
    .then((data) => {
      toast.dismiss(toastId);
      notify.success(messages.success);
      return data;
    })
    .catch((error) => {
      toast.dismiss(toastId);
      notify.error(messages.error);
      throw error;
    });
}

/** SweetAlert confirmation dialog. Resolves `true` when the user confirms. */
export async function confirmDialog({
  title = "Are you sure?",
  text,
  confirmText = "Confirm",
  cancelText = "Cancel",
  danger = true,
}: {
  title?: string;
  text: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}): Promise<boolean> {
  const { default: swal } = await import("sweetalert");
  const result = await swal({
    title,
    text,
    icon: "warning",
    buttons: [cancelText, confirmText],
    dangerMode: danger,
  });
  return Boolean(result);
}
