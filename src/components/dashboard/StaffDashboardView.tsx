"use client";

import Link from "next/link";
import {
  FiClock,
  FiPackage,
  FiSearch,
  FiShoppingBag,
  FiShoppingCart,
} from "react-icons/fi";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import { useT } from "@/i18n/LocaleProvider";
import { usePharmacyBranding } from "@/hooks/usePharmacyBranding";
import { formatDateTime } from "@/lib/format";
import type { StaffDashboardPayload } from "@/services/types/dashboard_interface";

export default function StaffDashboardView({
  data,
}: {
  data: StaffDashboardPayload;
}) {
  const { t, locale } = useT();
  const branding = usePharmacyBranding();
  const shift = data.currentShift;

  const actions = [
    {
      href: "/staff/pos",
      label: t("nav.pos"),
      desc: t("pos.cashOnlyNotice"),
      icon: FiShoppingCart,
    },
    {
      href: "/staff/purchases",
      label: t("nav.purchases"),
      desc: t("purchase.ocrWarning"),
      icon: FiShoppingBag,
    },
    {
      href: "/staff/medicines",
      label: t("nav.medicines"),
      desc: `${t("dashboard.availableMedicines")}: ${data.availableMedicinesCount}`,
      icon: FiPackage,
    },
    {
      href: "/staff/availability",
      label: t("nav.availability"),
      desc: t("inventory.availabilitySub"),
      icon: FiSearch,
    },
  ];

  return (
    <div className="space-y-6 p-4 lg:p-6">
      {/* Branded Tenant Identity Banner */}
      <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-4 shadow-sm">
        {branding.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={branding.logoUrl}
            alt={branding.displayName}
            className="size-11 shrink-0 rounded-xl border border-border bg-white object-contain p-1 shadow-xs"
          />
        ) : (
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-main-color/15 text-base font-extrabold text-main-color">
            {branding.displayName.slice(0, 1).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <h2 className="truncate text-base font-bold text-foreground">
            {branding.displayName}
          </h2>
          <p className="truncate text-xs text-muted-foreground">
            {[branding.activeBranch?.name, branding.primaryPhone]
              .filter(Boolean)
              .join(" · ") || branding.platformName}
          </p>
        </div>
      </div>

      {/* Strictly blind shift status banner (zero financial numbers) */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
            <FiClock className="size-6" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold">
                {shift ? t("dashboard.shiftOpen") : t("dashboard.openShiftFirst")}
              </h2>
              <StatusBadge value={shift ? "open" : "closed"} />
            </div>
            {shift && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {shift.branch?.name} · {t("shift.openedAt")}:{" "}
                {formatDateTime(shift.openedAt, locale)}
              </p>
            )}
          </div>
        </div>
        <Link
          href="/staff/shifts"
          className="inline-flex items-center gap-2 rounded-xl bg-main-color px-4 py-2.5 text-sm font-semibold text-white hover:bg-main-color/90"
        >
          <FiClock className="size-4" />
          {t("nav.shifts")}
        </Link>
      </div>

      {/* Quick Operational Actions */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {actions.map(({ href, label, desc, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="group rounded-2xl border border-border bg-card p-5 shadow-sm transition hover:border-main-color/50 hover:shadow-md"
          >
            <span className="mb-3 flex size-11 items-center justify-center rounded-xl bg-accent text-accent-foreground transition group-hover:bg-main-color group-hover:text-white">
              <Icon className="size-5" />
            </span>
            <h3 className="font-bold text-foreground">{label}</h3>
            <p className="mt-1 text-xs text-muted-foreground">{desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
