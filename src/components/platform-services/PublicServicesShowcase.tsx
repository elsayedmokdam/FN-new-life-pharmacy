"use client";

import { useEffect, useState } from "react";
import {
  FiBriefcase,
  FiCheckCircle,
  FiClock,
  FiInfo,
  FiPlus,
  FiSend,
  FiTag,
  FiTrash2,
} from "react-icons/fi";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import ServiceCard from "./ServiceCard";
import {
  formatServicePricingLabel,
  getLocalizedServiceText,
  getServiceImageUrl,
} from "./serviceDisplay.util";
import { useT } from "@/i18n/LocaleProvider";
import {
  createPublicServiceLeadAction,
  getPublicServicesAction,
} from "@/services/actions/platformServices.action";
import { notify } from "@/services/utils/helpers/alerts";
import type { PlatformServiceItem } from "@/services/types/platformService_interface";

interface PublicLeadLine {
  serviceId: string;
  quantity: number;
  notes: string;
}

export default function PublicServicesShowcase() {
  const { t, locale } = useT();
  const isAr = locale === "ar";
  const [services, setServices] = useState<PlatformServiceItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const [detailService, setDetailService] =
    useState<PlatformServiceItem | null>(null);
  const [leadModalOpen, setLeadModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedNumber, setSubmittedNumber] = useState<string | null>(null);

  const [lines, setLines] = useState<PublicLeadLine[]>([]);
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [pharmacyName, setPharmacyName] = useState("");
  const [location, setLocation] = useState("");
  const [preferredContactTime, setPreferredContactTime] = useState("");
  const [additionalDetails, setAdditionalDetails] = useState("");
  const [websiteHoneypot, setWebsiteHoneypot] = useState("");

  useEffect(() => {
    let active = true;
    getPublicServicesAction()
      .then((res) => {
        if (!active) return;
        if (res.ok) {
          setServices(res.data.data ?? []);
        }
        setLoaded(true);
      })
      .catch(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!loaded || services.length === 0) return null;

  const visibleServices = expanded ? services : services.slice(0, 3);

  const openLeadModal = (service: PlatformServiceItem) => {
    setSubmittedNumber(null);
    setLines([{ serviceId: service._id, quantity: 1, notes: "" }]);
    setLeadModalOpen(true);
  };

  const addServiceLine = () => {
    const unused = services.find(
      (s) => !lines.some((l) => l.serviceId === s._id),
    );
    const nextId = unused?._id ?? services[0]?._id ?? "";
    if (!nextId) return;
    setLines((prev) => [...prev, { serviceId: nextId, quantity: 1, notes: "" }]);
  };

  const updateLine = (idx: number, patch: Partial<PublicLeadLine>) => {
    setLines((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    );
  };

  const removeLine = (idx: number) => {
    setLines((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmitLead = async (e: React.FormEvent) => {
    e.preventDefault();
    const validLines = lines.filter((l) => l.serviceId);
    if (!validLines.length) {
      notify.error(t("services.selectAtLeastOne"));
      return;
    }
    if (
      !contactName.trim() ||
      !phone.trim() ||
      !pharmacyName.trim() ||
      !location.trim()
    ) {
      notify.error(t("services.fillRequiredFields"));
      return;
    }

    setSubmitting(true);
    const res = await createPublicServiceLeadAction({
      items: validLines.map((l) => ({
        serviceId: l.serviceId,
        quantity: Math.max(1, Number(l.quantity) || 1),
        notes: l.notes.trim() || undefined,
      })),
      contactName: contactName.trim(),
      phone: phone.trim(),
      email: email.trim() || undefined,
      pharmacyName: pharmacyName.trim(),
      location: location.trim(),
      preferredContactTime: preferredContactTime.trim() || undefined,
      additionalDetails: additionalDetails.trim() || undefined,
      website: websiteHoneypot,
    });
    setSubmitting(false);

    if (!res.ok) {
      notify.apiError(res.error);
      return;
    }

    const reqNum = res.data.data?.requestNumber ?? "";
    setSubmittedNumber(reqNum);
    notify.success(t("services.leadSubmittedSuccess"));
  };

  const closeLeadModal = () => {
    setLeadModalOpen(false);
    if (submittedNumber) {
      setSubmittedNumber(null);
      setContactName("");
      setPhone("");
      setEmail("");
      setPharmacyName("");
      setLocation("");
      setPreferredContactTime("");
      setAdditionalDetails("");
      setWebsiteHoneypot("");
    }
  };

  return (
    <section
      data-testid="public-services-showcase"
      className="w-full rounded-3xl border border-border bg-card/95 p-5 shadow-lg backdrop-blur-xs sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-main-color/15 text-main-color">
            <FiBriefcase className="size-4" />
          </span>
          <div>
            <h2 className="text-base font-extrabold text-foreground">
              {t("services.publicSectionTitle")}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t("services.publicSectionSubtitle")}
            </p>
          </div>
        </div>
        {services.length > 3 && (
          <AppButton
            size="sm"
            variant="outline"
            onClick={() => setExpanded((prev) => !prev)}
          >
            {expanded
              ? t("services.showLess")
              : t("services.showAllCount", { count: services.length })}
          </AppButton>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visibleServices.map((svc) => (
          <ServiceCard
            key={svc._id}
            service={svc}
            compact
            onViewDetails={setDetailService}
            onRequest={openLeadModal}
          />
        ))}
      </div>

      {/* Public Service Details Modal */}
      {detailService && (
        <Modal
          open={Boolean(detailService)}
          onClose={() => setDetailService(null)}
          title={getLocalizedServiceText(detailService, locale).name}
          size="md"
        >
          <div className="space-y-4">
            {getServiceImageUrl(detailService.imageFileId, "public") && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={getServiceImageUrl(detailService.imageFileId, "public")!}
                alt={getLocalizedServiceText(detailService, locale).name}
                className="h-44 w-full rounded-xl border border-border object-cover"
              />
            )}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-muted px-2.5 py-0.5 font-semibold">
                {t(`services.cat.${detailService.category}`)}
              </span>
              <span className="inline-flex items-center gap-1 font-bold text-main-color">
                <FiTag className="size-3.5" />
                {formatServicePricingLabel(detailService, t, locale)}
              </span>
              {(detailService.estimatedDeliveryAr ||
                detailService.estimatedDeliveryEn) && (
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                  <FiClock className="size-3.5" />
                  {isAr
                    ? detailService.estimatedDeliveryAr ||
                      detailService.estimatedDeliveryEn
                    : detailService.estimatedDeliveryEn ||
                      detailService.estimatedDeliveryAr}
                </span>
              )}
            </div>
            <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
              {(isAr
                ? detailService.detailedDescriptionAr ||
                  detailService.detailedDescriptionEn
                : detailService.detailedDescriptionEn ||
                  detailService.detailedDescriptionAr) ||
                getLocalizedServiceText(detailService, locale).shortDescription}
            </p>
            {(detailService.requirementsAr || detailService.requirementsEn) && (
              <div className="rounded-xl border border-border bg-muted/40 p-3 text-xs">
                <div className="mb-1 font-bold text-foreground">
                  {t("services.requirementsLabel")}
                </div>
                <p className="whitespace-pre-line text-muted-foreground">
                  {isAr
                    ? detailService.requirementsAr ||
                      detailService.requirementsEn
                    : detailService.requirementsEn ||
                      detailService.requirementsAr}
                </p>
              </div>
            )}
            {(detailService.contactDeliveryInfoAr ||
              detailService.contactDeliveryInfoEn) && (
              <div className="rounded-xl border border-border bg-muted/40 p-3 text-xs">
                <div className="mb-1 font-bold text-foreground">
                  {t("services.contactDeliveryLabel")}
                </div>
                <p className="whitespace-pre-line text-muted-foreground">
                  {isAr
                    ? detailService.contactDeliveryInfoAr ||
                      detailService.contactDeliveryInfoEn
                    : detailService.contactDeliveryInfoEn ||
                      detailService.contactDeliveryInfoAr}
                </p>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <AppButton
                variant="outline"
                onClick={() => setDetailService(null)}
              >
                {t("app.close")}
              </AppButton>
              <AppButton
                onClick={() => {
                  const chosen = detailService;
                  setDetailService(null);
                  openLeadModal(chosen);
                }}
              >
                {t("services.requestServiceBtn")}
              </AppButton>
            </div>
          </div>
        </Modal>
      )}

      {/* Public Lead Request Modal */}
      <Modal
        open={leadModalOpen}
        onClose={closeLeadModal}
        title={t("services.publicLeadModalTitle")}
        size="lg"
      >
        {submittedNumber ? (
          <div className="space-y-4 py-4 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600">
              <FiCheckCircle className="size-6" />
            </div>
            <h3 className="text-base font-bold text-foreground">
              {t("services.leadSubmittedSuccess")}
            </h3>
            <p className="text-xs text-muted-foreground">
              {t("services.leadSubmittedHint")}
            </p>
            <div className="mx-auto inline-flex items-center gap-2 rounded-xl border border-border bg-muted/50 px-4 py-2 font-mono text-sm font-bold text-foreground">
              <span>{t("services.requestRef")}:</span>
              <span dir="ltr">{submittedNumber}</span>
            </div>
            <div className="pt-2">
              <AppButton onClick={closeLeadModal}>{t("app.close")}</AppButton>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmitLead} className="space-y-4">
            <div className="flex items-start gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 text-xs text-sky-900 dark:text-sky-200">
              <FiInfo className="mt-0.5 size-4 shrink-0" />
              <span>{t("services.publicLeadNotice")}</span>
            </div>

            {/* Anti-spam honeypot */}
            <input
              type="text"
              name="website"
              value={websiteHoneypot}
              onChange={(e) => setWebsiteHoneypot(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="hidden"
            />

            {/* Selected Services */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-foreground">
                  {t("services.selectedServices")}
                </label>
                {services.length > 1 && lines.length < 10 && (
                  <button
                    type="button"
                    onClick={addServiceLine}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-main-color hover:underline"
                  >
                    <FiPlus className="size-3.5" />
                    {t("services.addAnotherService")}
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {lines.map((line, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2 rounded-xl border border-border bg-muted/30 p-2.5 sm:grid-cols-12"
                  >
                    <select
                      aria-label={t("services.serviceLabel")}
                      value={line.serviceId}
                      onChange={(e) =>
                        updateLine(idx, { serviceId: e.target.value })
                      }
                      className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs font-medium text-foreground sm:col-span-6"
                    >
                      {services.map((s) => (
                        <option key={s._id} value={s._id}>
                          {getLocalizedServiceText(s, locale).name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      aria-label={t("services.quantityLabel")}
                      value={line.quantity}
                      onChange={(e) =>
                        updateLine(idx, {
                          quantity: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground sm:col-span-2"
                    />
                    <input
                      type="text"
                      placeholder={t("services.itemNotesPlaceholder")}
                      value={line.notes}
                      onChange={(e) =>
                        updateLine(idx, { notes: e.target.value })
                      }
                      className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground sm:col-span-3"
                    />
                    <div className="flex items-center justify-end sm:col-span-1">
                      {lines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeLine(idx)}
                          aria-label={t("app.delete")}
                          className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-destructive hover:bg-destructive/10"
                        >
                          <FiTrash2 className="size-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Contact & Pharmacy Info */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-foreground">
                  {t("services.leadContactName")} *
                </span>
                <input
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder={t("services.leadContactNamePlaceholder")}
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-ring"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-foreground">
                  {t("services.leadPhone")} *
                </span>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+20 100 000 0000"
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-ring"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-foreground">
                  {t("services.leadPharmacyName")} *
                </span>
                <input
                  type="text"
                  required
                  value={pharmacyName}
                  onChange={(e) => setPharmacyName(e.target.value)}
                  placeholder={t("services.leadPharmacyNamePlaceholder")}
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-ring"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-foreground">
                  {t("services.leadLocation")} *
                </span>
                <input
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder={t("services.leadLocationPlaceholder")}
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-ring"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-foreground">
                  {t("services.leadEmailOptional")}
                </span>
                <input
                  type="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@pharmacy.com"
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-ring"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-foreground">
                  {t("services.preferredContactTime")}
                </span>
                <input
                  type="text"
                  value={preferredContactTime}
                  onChange={(e) => setPreferredContactTime(e.target.value)}
                  placeholder={t("services.preferredContactTimePlaceholder")}
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-ring"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-foreground">
                {t("services.additionalDetails")}
              </span>
              <textarea
                rows={3}
                value={additionalDetails}
                onChange={(e) => setAdditionalDetails(e.target.value)}
                placeholder={t("services.additionalDetailsPlaceholder")}
                className="w-full rounded-xl border border-input bg-background p-3 text-xs text-foreground outline-none focus:border-ring"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <AppButton
                type="button"
                variant="outline"
                onClick={closeLeadModal}
              >
                {t("app.cancel")}
              </AppButton>
              <AppButton type="submit" loading={submitting}>
                <FiSend className="size-3.5" />
                {t("services.submitRequestBtn")}
              </AppButton>
            </div>
          </form>
        )}
      </Modal>
    </section>
  );
}
