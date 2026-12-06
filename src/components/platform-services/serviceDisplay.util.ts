import type {
  PlatformServiceCategory,
  PlatformServiceItem,
  PlatformServicePlacement,
  PlatformServicePricingMode,
  ServiceSnapshot,
} from "@/services/types/platformService_interface";
import { formatMinor } from "@/lib/money";

export const SERVICE_CATEGORIES: PlatformServiceCategory[] = [
  "hardware_equipment",
  "installation_maintenance",
  "printing_branding",
  "digital_services",
  "training_consulting",
  "other_services",
];

export const SERVICE_PRICING_MODES: PlatformServicePricingMode[] = [
  "fixed",
  "starting_from",
  "price_range",
  "custom_quotation",
  "free",
];

export const SERVICE_PLACEMENTS: PlatformServicePlacement[] = [
  "owner_services_page",
  "owner_dashboard",
  "owner_sidebar",
  "owner_login_page",
  "owner_settings",
  "owner_subscription",
];

export function getServiceImageUrl(
  imageFileId: string | null | undefined,
  mode: "public" | "admin" = "public",
): string | null {
  if (!imageFileId) return null;
  return mode === "admin"
    ? `/api/files/${imageFileId}`
    : `/api/platform-services/images/${imageFileId}`;
}

export function getLocalizedServiceText(
  item: Pick<
    PlatformServiceItem | ServiceSnapshot,
    "nameEn" | "nameAr" | "shortDescriptionEn" | "shortDescriptionAr"
  >,
  locale: string,
) {
  const isAr = locale === "ar";
  return {
    name: (isAr ? item.nameAr : item.nameEn) || item.nameEn || item.nameAr,
    shortDescription:
      (isAr ? item.shortDescriptionAr : item.shortDescriptionEn) ||
      item.shortDescriptionEn ||
      item.shortDescriptionAr ||
      "",
  };
}

export function formatServicePricingLabel(
  item: Pick<
    PlatformServiceItem | ServiceSnapshot,
    "pricingMode" | "priceMinor" | "minPriceMinor" | "maxPriceMinor" | "currency"
  >,
  t: (key: string, params?: Record<string, string | number>) => string,
  locale: string,
): string {
  const cur = item.currency || "EGP";
  const curLabel = locale === "ar" && cur === "EGP" ? "ج.م" : cur;
  const fmt = (minor: number) => `${formatMinor(minor)} ${curLabel}`;
  switch (item.pricingMode) {
    case "free":
      return t("services.pricingFree");
    case "custom_quotation":
      return t("services.pricingCustomQuote");
    case "fixed":
      return item.priceMinor != null
        ? fmt(item.priceMinor)
        : t("services.pricingCustomQuote");
    case "starting_from":
      return item.priceMinor != null
        ? t("services.pricingStartingFromValue", {
            price: fmt(item.priceMinor),
          })
        : t("services.pricingCustomQuote");
    case "price_range":
      if (item.minPriceMinor != null && item.maxPriceMinor != null) {
        return `${fmt(item.minPriceMinor)} – ${fmt(item.maxPriceMinor)}`;
      }
      return t("services.pricingCustomQuote");
    default:
      return t("services.pricingCustomQuote");
  }
}
