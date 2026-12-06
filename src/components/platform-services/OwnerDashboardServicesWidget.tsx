"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FiArrowRight, FiBriefcase } from "react-icons/fi";
import { useT } from "@/i18n/LocaleProvider";
import { getOwnerServicesCatalogAction } from "@/services/actions/platformServices.action";
import type { PlatformServiceItem } from "@/services/types/platformService_interface";
import ServiceCard from "./ServiceCard";
import OwnerServiceRequestModal from "./OwnerServiceRequestModal";

/**
 * Compact, non-intrusive Owner Dashboard showcase for published Platform Services
 * configured with placement `owner_dashboard`. Renders nothing if none are configured.
 */
export default function OwnerDashboardServicesWidget() {
  const { t } = useT();
  const [services, setServices] = useState<PlatformServiceItem[]>([]);
  const [requestTarget, setRequestTarget] =
    useState<PlatformServiceItem | null>(null);

  useEffect(() => {
    let cancelled = false;
    getOwnerServicesCatalogAction({
      placement: "owner_dashboard",
      limit: 4,
    }).then((res) => {
      if (!cancelled && res.ok && res.data?.data?.data) {
        setServices(res.data.data.data);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!services.length) return null;

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
            <FiBriefcase className="size-4 text-main-color" />
            {t("services.dashboardShowcaseTitle")}
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {t("services.dashboardShowcaseSubtitle")}
          </p>
        </div>
        <Link
          href="/owner/services"
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-main-color hover:bg-muted"
        >
          <span>{t("services.viewAllServices")}</span>
          <FiArrowRight className="size-3.5 rtl:rotate-180" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {services.slice(0, 4).map((svc) => (
          <ServiceCard
            key={svc._id}
            service={svc}
            compact
            onRequest={setRequestTarget}
          />
        ))}
      </div>

      <OwnerServiceRequestModal
        open={!!requestTarget}
        onClose={() => setRequestTarget(null)}
        initialService={requestTarget}
        allServices={services}
      />
    </div>
  );
}
