"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FiArrowRight, FiClipboard, FiClock, FiTag } from "react-icons/fi";
import SearchInput from "@/components/shared/search-input/SearchInput";
import Modal from "@/components/shared/modal/Modal";
import AppButton from "@/components/shared/app-button/AppButton";
import IsEmpty from "@/components/shared/is-empty/IsEmpty";
import { useT } from "@/i18n/LocaleProvider";
import { getOwnerServicesCatalogAction } from "@/services/actions/platformServices.action";
import type {
  PlatformServiceCategory,
  PlatformServiceItem,
} from "@/services/types/platformService_interface";
import ServiceCard from "./ServiceCard";
import OwnerServiceRequestModal from "./OwnerServiceRequestModal";
import {
  formatServicePricingLabel,
  getLocalizedServiceText,
  getServiceImageUrl,
  SERVICE_CATEGORIES,
} from "./serviceDisplay.util";

export default function OwnerServicesMarketplaceView() {
  const { t, locale } = useT();
  const isAr = locale === "ar";
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [services, setServices] = useState<PlatformServiceItem[]>([]);

  const [detailSvc, setDetailSvc] = useState<PlatformServiceItem | null>(null);
  const [requestSvc, setRequestSvc] = useState<PlatformServiceItem | null>(null);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getOwnerServicesCatalogAction({
        limit: 100,
        category: (category || undefined) as PlatformServiceCategory | undefined,
        search: search.trim() || undefined,
      });
      if (res.ok && res.data?.data) {
        setServices(res.data.data.data ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [category, search]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      if (!cancelled) void loadCatalog();
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [loadCatalog]);

  return (
    <div className="space-y-3.5 p-3 lg:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder={t("services.searchPlaceholder")}
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-9 rounded-xl border border-input bg-background px-3 text-xs"
          >
            <option value="">{t("services.allCategories")}</option>
            {SERVICE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`services.cat.${c}`)}
              </option>
            ))}
          </select>
        </div>

        <Link
          href="/owner/service-requests"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-muted"
        >
          <FiClipboard className="size-3.5 text-main-color" />
          <span>{t("nav.myServiceRequests")}</span>
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-64 animate-pulse rounded-2xl border bg-muted/40"
            />
          ))}
        </div>
      ) : services.length === 0 ? (
        <div className="rounded-2xl border bg-card p-8">
          <IsEmpty message={t("services.emptyMarketplace")} />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {services.map((svc) => (
            <ServiceCard
              key={svc._id}
              service={svc}
              onViewDetails={setDetailSvc}
              onRequest={setRequestSvc}
            />
          ))}
        </div>
      )}

      {/* Service Detail Modal */}
      <Modal
        open={!!detailSvc}
        onClose={() => setDetailSvc(null)}
        title={
          detailSvc ? getLocalizedServiceText(detailSvc, locale).name : ""
        }
        size="lg"
      >
        {detailSvc && (
          <div className="space-y-3.5 text-xs">
            {getServiceImageUrl(detailSvc.imageFileId, "public") && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={getServiceImageUrl(detailSvc.imageFileId, "public")!}
                alt={getLocalizedServiceText(detailSvc, locale).name}
                className="max-h-56 w-full rounded-xl border object-cover"
              />
            )}

            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-muted px-2.5 py-1 font-semibold">
                {t(`services.cat.${detailSvc.category}`)}
              </span>
              <span className="inline-flex items-center gap-1 font-bold text-main-color">
                <FiTag className="size-3.5" />
                {formatServicePricingLabel(detailSvc, t, locale)}
              </span>
              {(detailSvc.estimatedDeliveryEn || detailSvc.estimatedDeliveryAr) && (
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                  <FiClock className="size-3.5" />
                  {isAr
                    ? detailSvc.estimatedDeliveryAr || detailSvc.estimatedDeliveryEn
                    : detailSvc.estimatedDeliveryEn || detailSvc.estimatedDeliveryAr}
                </span>
              )}
            </div>

            <p className="text-sm leading-relaxed text-foreground">
              {getLocalizedServiceText(detailSvc, locale).shortDescription}
            </p>

            {(detailSvc.detailedDescriptionEn ||
              detailSvc.detailedDescriptionAr) && (
              <div className="rounded-xl border bg-muted/20 p-3 whitespace-pre-line leading-relaxed text-foreground">
                {isAr
                  ? detailSvc.detailedDescriptionAr ||
                    detailSvc.detailedDescriptionEn
                  : detailSvc.detailedDescriptionEn ||
                    detailSvc.detailedDescriptionAr}
              </div>
            )}

            {(detailSvc.requirementsEn || detailSvc.requirementsAr) && (
              <div className="rounded-xl border p-3">
                <div className="mb-1 font-bold">{t("services.requirementsLabel")}</div>
                <p className="whitespace-pre-line text-muted-foreground">
                  {isAr
                    ? detailSvc.requirementsAr || detailSvc.requirementsEn
                    : detailSvc.requirementsEn || detailSvc.requirementsAr}
                </p>
              </div>
            )}

            {(detailSvc.contactDeliveryInfoEn ||
              detailSvc.contactDeliveryInfoAr) && (
              <div className="rounded-xl border p-3">
                <div className="mb-1 font-bold">{t("services.deliveryInfoLabel")}</div>
                <p className="text-muted-foreground">
                  {isAr
                    ? detailSvc.contactDeliveryInfoAr ||
                      detailSvc.contactDeliveryInfoEn
                    : detailSvc.contactDeliveryInfoEn ||
                      detailSvc.contactDeliveryInfoAr}
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <AppButton variant="outline" onClick={() => setDetailSvc(null)}>
                {t("app.close")}
              </AppButton>
              <AppButton
                onClick={() => {
                  const target = detailSvc;
                  setDetailSvc(null);
                  setRequestSvc(target);
                }}
              >
                <span>{t("services.requestServiceBtn")}</span>
                <FiArrowRight className="size-4 rtl:rotate-180" />
              </AppButton>
            </div>
          </div>
        )}
      </Modal>

      <OwnerServiceRequestModal
        open={!!requestSvc}
        onClose={() => setRequestSvc(null)}
        initialService={requestSvc}
        allServices={services}
      />
    </div>
  );
}
