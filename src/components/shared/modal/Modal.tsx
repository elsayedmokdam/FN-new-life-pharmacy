"use client";

import { useEffect } from "react";
import { FiX } from "react-icons/fi";
import { cn } from "@/lib/utils";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  size?: "sm" | "md" | "lg";
  preventClose?: boolean;
}

export default function Modal({
  open,
  onClose,
  title,
  children,
  size = "md",
  preventClose = false,
}: ModalProps) {
  useEffect(() => {
    if (!open || preventClose) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose, preventClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onMouseDown={(e) =>
        !preventClose && e.target === e.currentTarget && onClose()
      }
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "max-h-[92dvh] w-full min-w-0 overflow-y-auto rounded-t-2xl border border-border bg-card p-3.5 shadow-2xl sm:rounded-2xl sm:p-4",
          size === "sm" && "sm:max-w-md",
          size === "md" && "sm:max-w-xl",
          size === "lg" && "sm:max-w-3xl",
        )}
      >
        <div className="mb-3 flex items-center justify-between gap-2.5 border-b border-border/60 pb-2.5">
          <h2 className="min-w-0 break-words text-base font-bold text-foreground">
            {title}
          </h2>
          <button
            type="button"
            disabled={preventClose}
            onClick={() => !preventClose && onClose()}
            aria-label="close"
            className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
          >
            <FiX />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
