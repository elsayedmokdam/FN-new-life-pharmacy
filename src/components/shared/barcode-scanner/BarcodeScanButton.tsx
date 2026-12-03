"use client";

import { FiCamera, FiMaximize } from "react-icons/fi";
import AppButton from "@/components/shared/app-button/AppButton";
import { useT } from "@/i18n/LocaleProvider";

export default function BarcodeScanButton({
  onClick,
  label,
  icon = "barcode",
  variant = "outline",
  size = "default",
  disabled = false,
  className,
}: {
  onClick: () => void;
  label?: string;
  icon?: "barcode" | "camera";
  variant?: "default" | "outline" | "ghost" | "secondary" | "destructive";
  size?: "sm" | "default" | "lg";
  disabled?: boolean;
  className?: string;
}) {
  const { t } = useT();
  const Icon = icon === "camera" ? FiCamera : FiMaximize;

  return (
    <AppButton
      type="button"
      variant={variant}
      size={size}
      disabled={disabled}
      onClick={onClick}
      className={className}
    >
      <Icon className="size-4" />
      <span>{label ?? t("scanner.scanWithScanner")}</span>
    </AppButton>
  );
}
