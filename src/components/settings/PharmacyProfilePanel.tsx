"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  FiCheckCircle,
  FiImage,
  FiPlusSquare,
  FiRotateCcw,
  FiTrash2,
  FiUpload,
} from "react-icons/fi";
import AppButton from "@/components/shared/app-button/AppButton";
import DraftRecoveryBanner from "@/components/shared/draft/DraftRecoveryBanner";
import DraftStatusBadge from "@/components/shared/draft/DraftStatusBadge";
import { useT } from "@/i18n/LocaleProvider";
import { useAutoSaveDraft } from "@/hooks/useAutoSaveDraft";
import { useAppDispatch, useAppSelector } from "@/redux/store/hooks";
import { setPharmacyProfile } from "@/redux/store/slices/userSlice";
import {
  deletePharmacyLogoAction,
  updatePharmacyProfileAction,
  uploadPharmacyLogoAction,
} from "@/services/actions/settings.action";
import { confirmDialog, notify } from "@/services/utils/helpers/alerts";
import { safeAction } from "@/services/utils/safeAction";
import type { PharmacyProfile } from "@/services/types/settings_interface";

const ALLOWED_LOGO_TYPES = ["image/png", "image/jpeg"];
const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const MIN_LOGO_DIM = 64;
const MAX_LOGO_DIM = 2048;

function toFormState(profile: PharmacyProfile | null) {
  return {
    displayName: profile?.displayName ?? profile?.businessName ?? "",
    commercialName: profile?.commercialName ?? "",
    primaryPhone: profile?.primaryPhone ?? profile?.businessPhone ?? "",
    alternativePhone: profile?.alternativePhone ?? "",
    email: profile?.email ?? profile?.businessEmail ?? "",
    address: profile?.address ?? profile?.businessAddress ?? "",
    taxRegistrationNumber: profile?.taxRegistrationNumber ?? "",
    commercialRegistrationNumber: profile?.commercialRegistrationNumber ?? "",
    website: profile?.website ?? "",
    facebook: profile?.socialLinks?.facebook ?? "",
    instagram: profile?.socialLinks?.instagram ?? "",
    whatsapp: profile?.socialLinks?.whatsapp ?? "",
    receiptHeader: profile?.receiptHeader ?? "",
    receiptFooter: profile?.receiptFooter ?? "",
    additionalNotes: profile?.additionalNotes ?? "",
  };
}

function readBrowserImageDimensions(
  file: File,
): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || typeof Image === "undefined") {
      return resolve(null);
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const dims = { width: img.naturalWidth, height: img.naturalHeight };
      URL.revokeObjectURL(url);
      resolve(dims);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

export default function PharmacyProfilePanel({
  initialProfile,
  canEdit,
}: {
  initialProfile: PharmacyProfile | null;
  canEdit: boolean;
}) {
  const { t } = useT();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const reduxProfile = useAppSelector((s) => s.user.pharmacyProfile ?? null);
  const currentProfile = reduxProfile ?? initialProfile;

  const [savedSnapshot, setSavedSnapshot] = useState<PharmacyProfile | null>(
    currentProfile,
  );
  const [form, setForm] = useState(() => toFormState(currentProfile));
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [saving, startSave] = useTransition();
  const [uploadingLogo, startLogo] = useTransition();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const baselineForm = toFormState(savedSnapshot ?? currentProfile);
  const profileDirty =
    JSON.stringify(form) !== JSON.stringify(baselineForm);

  const profileDraft = useAutoSaveDraft({
    formType: "pharmacy_profile",
    draftId: "tenant_profile",
    data: form,
    isDirty: profileDirty,
    enabled: canEdit,
    onRestore: (saved) => {
      if (saved && typeof saved === "object") {
        setForm((prev) => ({ ...prev, ...saved }));
      }
    },
  });

  const logoSrc = localPreview || currentProfile?.logoUrl || null;

  const handleField = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleCancel = () => {
    setForm(toFormState(savedSnapshot ?? currentProfile));
    setLogoError(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    const displayName = form.displayName.trim();
    if (displayName.length < 2) {
      return notify.error(t("pharmacyProfile.displayNameRequired"));
    }

    startSave(async () => {
      const res = await safeAction(() =>
        updatePharmacyProfileAction({
          displayName,
          commercialName: form.commercialName.trim() || null,
          primaryPhone: form.primaryPhone.trim() || null,
          alternativePhone: form.alternativePhone.trim() || null,
          email: form.email.trim() || null,
          address: form.address.trim() || null,
          taxRegistrationNumber: form.taxRegistrationNumber.trim() || null,
          commercialRegistrationNumber:
            form.commercialRegistrationNumber.trim() || null,
          website: form.website.trim() || null,
          socialLinks: {
            facebook: form.facebook.trim() || null,
            instagram: form.instagram.trim() || null,
            whatsapp: form.whatsapp.trim() || null,
          },
          receiptHeader: form.receiptHeader.trim() || null,
          receiptFooter: form.receiptFooter.trim() || null,
          additionalNotes: form.additionalNotes.trim() || null,
        }),
      );
      if (!res.ok) return notify.apiError(res.error);
      const updated = res.data.data;
      profileDraft.clearDraftOnSuccess();
      setSavedSnapshot(updated);
      setForm(toFormState(updated));
      dispatch(setPharmacyProfile(updated));
      notify.success(t("pharmacyProfile.savedSuccess"));
      router.refresh();
    });
  };

  const handleLogoFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    setLogoError(null);
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !canEdit) return;

    if (!ALLOWED_LOGO_TYPES.includes(file.type)) {
      const msg = t("pharmacyProfile.logoFormatError");
      setLogoError(msg);
      notify.error(msg);
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      const msg = t("pharmacyProfile.logoSizeError");
      setLogoError(msg);
      notify.error(msg);
      return;
    }

    const dims = await readBrowserImageDimensions(file);
    if (
      dims &&
      (dims.width < MIN_LOGO_DIM ||
        dims.height < MIN_LOGO_DIM ||
        dims.width > MAX_LOGO_DIM ||
        dims.height > MAX_LOGO_DIM)
    ) {
      const msg = t("pharmacyProfile.logoDimensionsError");
      setLogoError(msg);
      notify.error(msg);
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setLocalPreview(previewUrl);

    startLogo(async () => {
      try {
        const fd = new FormData();
        fd.append("logo", file);
        const res = await safeAction(() => uploadPharmacyLogoAction(fd));
        if (!res.ok) {
          setLocalPreview(null);
          notify.apiError(res.error);
          return;
        }
        const updated = res.data.data;
        setSavedSnapshot(updated);
        setLocalPreview(null);
        dispatch(setPharmacyProfile(updated));
        notify.success(t("pharmacyProfile.logoUploaded"));
        router.refresh();
      } finally {
        URL.revokeObjectURL(previewUrl);
      }
    });
  };

  const handleDeleteLogo = async () => {
    if (!canEdit || !currentProfile?.logoFileId) return;
    const ok = await confirmDialog({
      title: t("app.confirm"),
      text: t("pharmacyProfile.removeLogo"),
      confirmText: t("app.confirm"),
      cancelText: t("app.cancel"),
      danger: true,
    });
    if (!ok) return;
    startLogo(async () => {
      const res = await safeAction(() => deletePharmacyLogoAction());
      if (!res.ok) return notify.apiError(res.error);
      const updated = res.data.data;
      profileDraft.clearDraftOnSuccess();
      setSavedSnapshot(updated);
      setLocalPreview(null);
      dispatch(setPharmacyProfile(updated));
      notify.success(t("pharmacyProfile.logoRemoved"));
      router.refresh();
    });
  };

  return (
    <div className="max-w-3xl space-y-5">
      {canEdit && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <DraftRecoveryBanner draft={profileDraft} className="flex-1" />
          <DraftStatusBadge status={profileDraft.status} />
        </div>
      )}
      {!canEdit && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-300">
          {t("pharmacyProfile.readOnlyNotice")}
        </div>
      )}

      {/* Logo Upload & Preview Card */}
      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border bg-muted/40">
            {logoSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoSrc}
                alt={form.displayName || t("pharmacyProfile.logo")}
                className="size-full bg-white object-contain p-1.5"
              />
            ) : (
              <span className="flex size-12 items-center justify-center rounded-xl bg-main-color/15 text-main-color">
                <FiPlusSquare className="size-6" />
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
              <FiImage className="size-4 text-main-color" />
              {t("pharmacyProfile.logoTitle")}
            </h3>
            <p className="text-xs text-muted-foreground">
              {t("pharmacyProfile.logoHint")}
            </p>
            {logoError && (
              <p role="alert" className="text-xs font-semibold text-destructive">
                {logoError}
              </p>
            )}
            {canEdit && (
              <div className="flex flex-wrap items-center gap-2 pt-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={handleLogoFileChange}
                  className="hidden"
                  data-testid="pharmacy-logo-input"
                />
                <AppButton
                  type="button"
                  size="sm"
                  variant="outline"
                  loading={uploadingLogo}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <FiUpload className="size-3.5" />
                  {currentProfile?.logoFileId
                    ? t("pharmacyProfile.replaceLogo")
                    : t("pharmacyProfile.uploadLogo")}
                </AppButton>
                {currentProfile?.logoFileId && (
                  <AppButton
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={uploadingLogo}
                    onClick={handleDeleteLogo}
                  >
                    <FiTrash2 className="size-3.5 text-destructive" />
                    {t("pharmacyProfile.removeLogo")}
                  </AppButton>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Identity & Contact Form */}
      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm"
      >
        <div>
          <h3 className="text-base font-bold text-foreground">
            {t("pharmacyProfile.sectionIdentity")}
          </h3>
          <p className="text-xs text-muted-foreground">
            {t("pharmacyProfile.sectionSubtitle")}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="pharmacy-display-name"
              className="mb-1 block text-xs font-semibold text-muted-foreground"
            >
              {t("pharmacyProfile.displayName")} *
            </label>
            <input
              id="pharmacy-display-name"
              required
              disabled={!canEdit}
              value={form.displayName}
              onChange={(e) => handleField("displayName", e.target.value)}
              placeholder={t("pharmacyProfile.displayNamePlaceholder")}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-semibold text-foreground disabled:opacity-60"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="pharmacy-commercial-name"
              className="mb-1 block text-xs font-semibold text-muted-foreground"
            >
              {t("pharmacyProfile.commercialName")}
            </label>
            <input
              id="pharmacy-commercial-name"
              disabled={!canEdit}
              value={form.commercialName}
              onChange={(e) => handleField("commercialName", e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground disabled:opacity-60"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("pharmacyProfile.primaryPhone")}
            </label>
            <input
              dir="ltr"
              disabled={!canEdit}
              value={form.primaryPhone}
              onChange={(e) => handleField("primaryPhone", e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground disabled:opacity-60"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("pharmacyProfile.alternativePhone")}
            </label>
            <input
              dir="ltr"
              disabled={!canEdit}
              value={form.alternativePhone}
              onChange={(e) => handleField("alternativePhone", e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground disabled:opacity-60"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("pharmacyProfile.email")}
            </label>
            <input
              type="email"
              dir="ltr"
              disabled={!canEdit}
              value={form.email}
              onChange={(e) => handleField("email", e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground disabled:opacity-60"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("pharmacyProfile.website")}
            </label>
            <input
              type="url"
              dir="ltr"
              disabled={!canEdit}
              value={form.website}
              onChange={(e) => handleField("website", e.target.value)}
              placeholder="https://"
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground disabled:opacity-60"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("pharmacyProfile.address")}
            </label>
            <input
              disabled={!canEdit}
              value={form.address}
              onChange={(e) => handleField("address", e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground disabled:opacity-60"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("pharmacyProfile.taxRegistrationNumber")}
            </label>
            <input
              dir="ltr"
              disabled={!canEdit}
              value={form.taxRegistrationNumber}
              onChange={(e) =>
                handleField("taxRegistrationNumber", e.target.value)
              }
              className="h-10 w-full rounded-xl border border-input bg-background px-3 font-mono text-sm text-foreground disabled:opacity-60"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("pharmacyProfile.commercialRegistrationNumber")}
            </label>
            <input
              dir="ltr"
              disabled={!canEdit}
              value={form.commercialRegistrationNumber}
              onChange={(e) =>
                handleField("commercialRegistrationNumber", e.target.value)
              }
              className="h-10 w-full rounded-xl border border-input bg-background px-3 font-mono text-sm text-foreground disabled:opacity-60"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("pharmacyProfile.facebook")}
            </label>
            <input
              type="url"
              dir="ltr"
              disabled={!canEdit}
              value={form.facebook}
              onChange={(e) => handleField("facebook", e.target.value)}
              placeholder="https://facebook.com/..."
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground disabled:opacity-60"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("pharmacyProfile.instagram")}
            </label>
            <input
              type="url"
              dir="ltr"
              disabled={!canEdit}
              value={form.instagram}
              onChange={(e) => handleField("instagram", e.target.value)}
              placeholder="https://instagram.com/..."
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground disabled:opacity-60"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("branch.receiptHeader")}
            </label>
            <input
              disabled={!canEdit}
              value={form.receiptHeader}
              onChange={(e) => handleField("receiptHeader", e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground disabled:opacity-60"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("pharmacyProfile.defaultReceiptFooter")}
            </label>
            <textarea
              rows={2}
              disabled={!canEdit}
              value={form.receiptFooter}
              onChange={(e) => handleField("receiptFooter", e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground disabled:opacity-60"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("pharmacyProfile.additionalNotes")}
            </label>
            <textarea
              rows={2}
              disabled={!canEdit}
              value={form.additionalNotes}
              onChange={(e) => handleField("additionalNotes", e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground disabled:opacity-60"
            />
          </div>
        </div>

        {canEdit && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
            <AppButton
              type="button"
              variant="ghost"
              disabled={saving}
              onClick={handleCancel}
            >
              <FiRotateCcw className="size-4" />
              {t("common.cancel")}
            </AppButton>
            <AppButton type="submit" loading={saving}>
              <FiCheckCircle className="size-4" />
              {t("common.save")}
            </AppButton>
          </div>
        )}
      </form>
    </div>
  );
}
