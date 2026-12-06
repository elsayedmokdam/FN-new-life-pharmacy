"use client";

import { FiArrowRight, FiBriefcase, FiClock, FiInfo, FiTag } from "react-icons/fi";
import AppButton from "@/components/shared/app-button/AppButton";
import { useT } from "@/i18n/LocaleProvider";
import type { PlatformServiceItem } from "@/services/types/platformService_interface";
import {
  formatServicePricingLabel,
  getLocalizedServiceText,
  getServiceImageUrl,
} from "./serviceDisplay.util";

export default function ServiceCard({
  service,
  onRequest,
  onViewDetails,
  compact = false,
}: {
  service: PlatformServiceItem;
  onRequest: (service: PlatformServiceItem) => void;
  onViewDetails?: (service: PlatformServiceItem) => void;
  compact?: boolean;
}) {
  const { t, locale } = useT();
  const isAr = locale === "ar";
  const { name, shortDescription } = getLocalizedServiceText(service, locale);
  const delivery =
    (isAr ? service.estimatedDeliveryAr : service.estimatedDeliveryEn) ||
    service.estimatedDeliveryEn ||
    service.estimatedDeliveryAr ||
    "";
  const imageUrl = getServiceImageUrl(service.imageFileId, "public");
  const priceLabel = formatServicePricingLabel(service, t, locale);

  return (
    <div
      data-testid="platform-service-card"
      className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs transition hover:border-main-color/50 hover:shadow-md"
    >
      <div
        className={`relative w-full overflow-hidden bg-gradient-to-br from-teal-500/10 via-sky-500/10 to-muted ${compact ? "h-28" : "h-36"}`}
      >
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageUrl}
            alt={name}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-main-color/40">
            <FiBriefcase className="size-10" />
          </div>
        )}
        <span className="absolute start-2.5 top-2.5 rounded-full border border-border/60 bg-card/90 px-2.5 py-0.5 text-[10px] font-semibold text-foreground backdrop-blur">
          {t(`services.cat.${service.category}`)}
        </span>
        {service.isFeatured && (
          <span className="absolute end-2.5 top-2.5 rounded-full bg-main-color px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
            {t("services.featured")}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between gap-2.5 p-3.5">
        <div className="space-y-1.5">
          <h3 className="line-clamp-1 text-sm font-bold text-foreground">
            {name}
          </h3>
          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {shortDescription}
          </p>
        </div>

        <div className="space-y-2 border-t border-border/60 pt-2.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
            <span className="inline-flex items-center gap-1 font-bold text-main-color">
              <FiTag className="size-3.5 shrink-0" />
              <span>{priceLabel}</span>
            </span>
            {delivery && (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <FiClock className="size-3 shrink-0" />
                <span className="truncate">{delivery}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {onViewDetails && (
              <AppButton
                size="sm"
                variant="outline"
                className="flex-1"
                onClick={() => onViewDetails(service)}
              >
                <FiInfo className="size-3.5" />
                {t("services.detailsBtn")}
              </AppButton>
            )}
            <AppButton
              size="sm"
              className="flex-1"
              onClick={() => onRequest(service)}
            >
              <span>{t("services.requestServiceBtn")}</span>
              <FiArrowRight className="size-3.5 rtl:rotate-180" />
            </AppButton>
          </div>
        </div>
      </div>
    </div>
  );
}
