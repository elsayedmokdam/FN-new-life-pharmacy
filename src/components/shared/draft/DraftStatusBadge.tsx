"use client";

import {
  FiAlertCircle,
  FiCheck,
  FiClock,
  FiLoader,
  FiRotateCcw,
} from "react-icons/fi";
import { useT } from "@/i18n/LocaleProvider";
import { cn } from "@/lib/utils";
import type { DraftSaveStatus } from "@/hooks/useAutoSaveDraft";

export default function DraftStatusBadge({
  status,
  className,
}: {
  status: DraftSaveStatus;
  className?: string;
}) {
  const { t } = useT();

  if (status === "idle" || status === "expired") return null;

  const config: Record<
    Exclude<DraftSaveStatus, "idle" | "expired">,
    { label: string; cls: string; icon: React.ReactNode }
  > = {
    unsaved: {
      label: t("draft.statusUnsaved"),
      cls: "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300",
      icon: <FiClock className="size-3" />,
    },
    saving: {
      label: t("draft.statusSaving"),
      cls: "border-main-color/30 bg-main-color/10 text-main-color",
      icon: <FiLoader className="size-3 animate-spin" />,
    },
    saved: {
      label: t("draft.statusSaved"),
      cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
      icon: <FiCheck className="size-3" />,
    },
    restored: {
      label: t("draft.statusRestored"),
      cls: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
      icon: <FiRotateCcw className="size-3" />,
    },
    conflict: {
      label: t("draft.statusConflict"),
      cls: "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300",
      icon: <FiAlertCircle className="size-3" />,
    },
    error: {
      label: t("draft.statusError"),
      cls: "border-destructive/30 bg-destructive/10 text-destructive",
      icon: <FiAlertCircle className="size-3" />,
    },
  };

  const item = config[status];
  if (!item) return null;

  return (
    <span
      data-testid="draft-status-badge"
      data-draft-status={status}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        item.cls,
        className,
      )}
    >
      {item.icon}
      <span>{item.label}</span>
    </span>
  );
}
