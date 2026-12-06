"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FiHeadphones, FiSave } from "react-icons/fi";
import AppButton from "@/components/shared/app-button/AppButton";
import PlatformContactCard, {
  invalidatePlatformContactCache,
} from "@/components/shared/platform-contact/PlatformContactCard";
import { useT } from "@/i18n/LocaleProvider";
import { updatePlatformContactAction } from "@/services/actions/settings.action";
import { notify } from "@/services/utils/helpers/alerts";
import type {
  AdminPlatformContact,
  UpdatePlatformContactPayload,
} from "@/services/types/settings_interface";

export default function PlatformContactSettingsPanel({
  initial,
}: {
  initial: AdminPlatformContact;
}) {
  const { t } = useT();
  const router = useRouter();
  const [form, setForm] = useState<AdminPlatformContact>(initial);
  const [saving, setSaving] = useState(false);

  const setField = <K extends keyof AdminPlatformContact>(
    key: K,
    val: AdminPlatformContact[K],
  ) => setForm((prev) => ({ ...prev, [key]: val }));

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload: UpdatePlatformContactPayload = {
      platformDisplayName: form.platformDisplayName || null,
      platformDisplayNameAr: form.platformDisplayNameAr || null,
      primaryPhone: form.primaryPhone || null,
      primaryPhoneEnabled: form.primaryPhoneEnabled,
      secondaryPhone: form.secondaryPhone || null,
      secondaryPhoneEnabled: form.secondaryPhoneEnabled,
      whatsappNumber: form.whatsappNumber || null,
      whatsappEnabled: form.whatsappEnabled,
      whatsappDefaultMessage: form.whatsappDefaultMessage || null,
      whatsappDefaultMessageAr: form.whatsappDefaultMessageAr || null,
      supportEmail: form.supportEmail || null,
      supportEmailEnabled: form.supportEmailEnabled,
      salesContactName: form.salesContactName || null,
      salesPhone: form.salesPhone || null,
      salesEmail: form.salesEmail || null,
      salesWhatsapp: form.salesWhatsapp || null,
      salesContactEnabled: form.salesContactEnabled,
      technicalSupportName: form.technicalSupportName || null,
      technicalSupportPhone: form.technicalSupportPhone || null,
      technicalSupportEmail: form.technicalSupportEmail || null,
      technicalSupportWhatsapp: form.technicalSupportWhatsapp || null,
      technicalSupportEnabled: form.technicalSupportEnabled,
      workingHours: form.workingHours || null,
      workingHoursAr: form.workingHoursAr || null,
      availabilityMessage: form.availabilityMessage || null,
      availabilityMessageAr: form.availabilityMessageAr || null,
      websiteUrl: form.websiteUrl || null,
      websiteUrlEnabled: form.websiteUrlEnabled,
      supportUrl: form.supportUrl || null,
      supportUrlEnabled: form.supportUrlEnabled,
      welcomeMessage: form.welcomeMessage || null,
      welcomeMessageAr: form.welcomeMessageAr || null,
      showOnSignInPage: form.showOnSignInPage,
    };

    const res = await updatePlatformContactAction(payload);
    setSaving(false);
    if (!res.ok) return notify.apiError(res.error);
    if (res.data?.data) {
      setForm(res.data.data);
    }
    invalidatePlatformContactCache();
    notify.success(t("app.savedSuccess"));
    router.refresh();
  };

  const inputCls =
    "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-main-color";

  return (
    <div className="space-y-6">
      <form
        onSubmit={onSave}
        className="space-y-6 rounded-2xl border border-border bg-card p-5 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-main-color/15 text-main-color">
              <FiHeadphones className="size-4" />
            </span>
            <div>
              <h3 className="text-base font-bold text-foreground">
                {t("platformContact.adminTitle")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("platformContact.adminSubtitle")}
              </p>
            </div>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
            <input
              type="checkbox"
              checked={form.showOnSignInPage}
              onChange={(e) => setField("showOnSignInPage", e.target.checked)}
              className="size-4 accent-main-color"
            />
            {t("platformContact.showOnSignInPage")}
          </label>
        </div>

        {/* Display Names */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("platformContact.displayNameEn")}
            </label>
            <input
              className={inputCls}
              value={form.platformDisplayName ?? ""}
              onChange={(e) => setField("platformDisplayName", e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("platformContact.displayNameAr")}
            </label>
            <input
              className={inputCls}
              dir="rtl"
              value={form.platformDisplayNameAr ?? ""}
              onChange={(e) => setField("platformDisplayNameAr", e.target.value)}
            />
          </div>
        </div>

        {/* Core Channels */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold">{t("platformContact.primaryPhone")}</label>
              <label className="inline-flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={form.primaryPhoneEnabled}
                  onChange={(e) => setField("primaryPhoneEnabled", e.target.checked)}
                  className="accent-main-color"
                />
                {t("platformContact.enabled")}
              </label>
            </div>
            <input
              className={inputCls}
              dir="ltr"
              placeholder="+20 100 000 0000"
              value={form.primaryPhone ?? ""}
              onChange={(e) => setField("primaryPhone", e.target.value)}
            />
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold">{t("platformContact.secondaryPhone")}</label>
              <label className="inline-flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={form.secondaryPhoneEnabled}
                  onChange={(e) => setField("secondaryPhoneEnabled", e.target.checked)}
                  className="accent-main-color"
                />
                {t("platformContact.enabled")}
              </label>
            </div>
            <input
              className={inputCls}
              dir="ltr"
              placeholder="+20 111 000 0000"
              value={form.secondaryPhone ?? ""}
              onChange={(e) => setField("secondaryPhone", e.target.value)}
            />
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold">{t("platformContact.whatsapp")}</label>
              <label className="inline-flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={form.whatsappEnabled}
                  onChange={(e) => setField("whatsappEnabled", e.target.checked)}
                  className="accent-main-color"
                />
                {t("platformContact.enabled")}
              </label>
            </div>
            <input
              className={inputCls}
              dir="ltr"
              placeholder="+20 100 000 0000"
              value={form.whatsappNumber ?? ""}
              onChange={(e) => setField("whatsappNumber", e.target.value)}
            />
            <input
              className={inputCls}
              placeholder={t("platformContact.whatsappDefaultMsgEn")}
              value={form.whatsappDefaultMessage ?? ""}
              onChange={(e) => setField("whatsappDefaultMessage", e.target.value)}
            />
            <input
              className={inputCls}
              dir="rtl"
              placeholder={t("platformContact.whatsappDefaultMsgAr")}
              value={form.whatsappDefaultMessageAr ?? ""}
              onChange={(e) => setField("whatsappDefaultMessageAr", e.target.value)}
            />
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold">{t("platformContact.supportEmail")}</label>
              <label className="inline-flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={form.supportEmailEnabled}
                  onChange={(e) => setField("supportEmailEnabled", e.target.checked)}
                  className="accent-main-color"
                />
                {t("platformContact.enabled")}
              </label>
            </div>
            <input
              type="email"
              className={inputCls}
              dir="ltr"
              placeholder="support@newlifepharmacy.com"
              value={form.supportEmail ?? ""}
              onChange={(e) => setField("supportEmail", e.target.value)}
            />
          </div>
        </div>

        {/* Departments: Sales & Technical Support */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold">{t("platformContact.salesDept")}</label>
              <label className="inline-flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={form.salesContactEnabled}
                  onChange={(e) => setField("salesContactEnabled", e.target.checked)}
                  className="accent-main-color"
                />
                {t("platformContact.enabled")}
              </label>
            </div>
            <input
              className={inputCls}
              placeholder={t("platformContact.deptLabelPlaceholder")}
              value={form.salesContactName ?? ""}
              onChange={(e) => setField("salesContactName", e.target.value)}
            />
            <input
              className={inputCls}
              dir="ltr"
              placeholder={t("platformContact.phonePlaceholder")}
              value={form.salesPhone ?? ""}
              onChange={(e) => setField("salesPhone", e.target.value)}
            />
            <input
              className={inputCls}
              dir="ltr"
              type="email"
              placeholder={t("platformContact.emailPlaceholder")}
              value={form.salesEmail ?? ""}
              onChange={(e) => setField("salesEmail", e.target.value)}
            />
            <input
              className={inputCls}
              dir="ltr"
              placeholder={t("platformContact.whatsappPlaceholder")}
              value={form.salesWhatsapp ?? ""}
              onChange={(e) => setField("salesWhatsapp", e.target.value)}
            />
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold">{t("platformContact.techSupportDept")}</label>
              <label className="inline-flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={form.technicalSupportEnabled}
                  onChange={(e) => setField("technicalSupportEnabled", e.target.checked)}
                  className="accent-main-color"
                />
                {t("platformContact.enabled")}
              </label>
            </div>
            <input
              className={inputCls}
              placeholder={t("platformContact.deptLabelPlaceholder")}
              value={form.technicalSupportName ?? ""}
              onChange={(e) => setField("technicalSupportName", e.target.value)}
            />
            <input
              className={inputCls}
              dir="ltr"
              placeholder={t("platformContact.phonePlaceholder")}
              value={form.technicalSupportPhone ?? ""}
              onChange={(e) => setField("technicalSupportPhone", e.target.value)}
            />
            <input
              className={inputCls}
              dir="ltr"
              type="email"
              placeholder={t("platformContact.emailPlaceholder")}
              value={form.technicalSupportEmail ?? ""}
              onChange={(e) => setField("technicalSupportEmail", e.target.value)}
            />
            <input
              className={inputCls}
              dir="ltr"
              placeholder={t("platformContact.whatsappPlaceholder")}
              value={form.technicalSupportWhatsapp ?? ""}
              onChange={(e) => setField("technicalSupportWhatsapp", e.target.value)}
            />
          </div>
        </div>

        {/* URLs, Working Hours & Messages */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold">{t("platformContact.website")}</label>
              <label className="inline-flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={form.websiteUrlEnabled}
                  onChange={(e) => setField("websiteUrlEnabled", e.target.checked)}
                  className="accent-main-color"
                />
                {t("platformContact.enabled")}
              </label>
            </div>
            <input
              className={inputCls}
              dir="ltr"
              placeholder="https://newlifepharmacy.com"
              value={form.websiteUrl ?? ""}
              onChange={(e) => setField("websiteUrl", e.target.value)}
            />
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold">{t("platformContact.supportPortal")}</label>
              <label className="inline-flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={form.supportUrlEnabled}
                  onChange={(e) => setField("supportUrlEnabled", e.target.checked)}
                  className="accent-main-color"
                />
                {t("platformContact.enabled")}
              </label>
            </div>
            <input
              className={inputCls}
              dir="ltr"
              placeholder="https://support.newlifepharmacy.com"
              value={form.supportUrl ?? ""}
              onChange={(e) => setField("supportUrl", e.target.value)}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("platformContact.workingHoursEn")}
            </label>
            <input
              className={inputCls}
              placeholder="Sat–Thu, 9:00 AM – 6:00 PM (Cairo)"
              value={form.workingHours ?? ""}
              onChange={(e) => setField("workingHours", e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("platformContact.workingHoursAr")}
            </label>
            <input
              className={inputCls}
              dir="rtl"
              placeholder="السبت – الخميس، 9 صباحاً – 6 مساءً"
              value={form.workingHoursAr ?? ""}
              onChange={(e) => setField("workingHoursAr", e.target.value)}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("platformContact.availabilityEn")}
            </label>
            <input
              className={inputCls}
              value={form.availabilityMessage ?? ""}
              onChange={(e) => setField("availabilityMessage", e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("platformContact.availabilityAr")}
            </label>
            <input
              className={inputCls}
              dir="rtl"
              value={form.availabilityMessageAr ?? ""}
              onChange={(e) => setField("availabilityMessageAr", e.target.value)}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("platformContact.welcomeMessageEn")}
            </label>
            <textarea
              rows={2}
              className={inputCls}
              value={form.welcomeMessage ?? ""}
              onChange={(e) => setField("welcomeMessage", e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("platformContact.welcomeMessageAr")}
            </label>
            <textarea
              rows={2}
              dir="rtl"
              className={inputCls}
              value={form.welcomeMessageAr ?? ""}
              onChange={(e) => setField("welcomeMessageAr", e.target.value)}
            />
          </div>
        </div>

        <div className="flex justify-end">
          <AppButton type="submit" loading={saving}>
            <FiSave className="size-4" />
            {t("app.save")}
          </AppButton>
        </div>
      </form>

      {form.publicPreview && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            {t("platformContact.ownerPreview")}
          </h4>
          <PlatformContactCard contact={form.publicPreview} variant="full" />
        </div>
      )}
    </div>
  );
}
