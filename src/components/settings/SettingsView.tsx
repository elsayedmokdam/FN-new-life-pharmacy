"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import { FiGlobe, FiLock, FiMonitor, FiMoon, FiSend, FiSun } from "react-icons/fi";
import SegmentedTabs from "@/components/shared/segmented-tabs/SegmentedTabs";
import AppForm from "@/components/shared/app-form/AppForm";
import AppInput from "@/components/shared/app-input/AppInput";
import AppSelectOptions from "@/components/shared/app-select-options/AppSelectOptions";
import AppCheckbox from "@/components/shared/app-checkbox/AppCheckbox";
import AppTextarea from "@/components/shared/app-textarea/AppTextarea";
import AppButton from "@/components/shared/app-button/AppButton";
import FeatureUpgradeNotice from "@/components/shared/feature-gate/FeatureUpgradeNotice";
import { useT } from "@/i18n/LocaleProvider";
import { useSubscriptionFeature } from "@/hooks/useSubscriptionFeature";
import { useAppDispatch, useAppSelector } from "@/redux/store/hooks";
import { setPharmacyProfile } from "@/redux/store/slices/userSlice";
import PharmacyProfilePanel from "./PharmacyProfilePanel";
import PlatformContactSettingsPanel from "./PlatformContactSettingsPanel";
import WorkspaceCustomizationPanel from "./WorkspaceCustomizationPanel";
import { formatRate, parseRateBps } from "@/lib/money";
import $SCHEMAS_REPOSITORY from "@/schemas/schemas.repo";
import { setLocaleAction } from "@/services/actions/locale.action";
import {
  changePasswordAction,
  updateProfileAction,
} from "@/services/actions/auth.action";
import {
  sendDeadStockNowAction,
  sendTestWhatsappAction,
  updateBusinessSettingsAction,
  updateInventorySettingsAction,
  updatePlatformSettingsAction,
  updateWhatsappSettingsAction,
} from "@/services/actions/settings.action";
import { notify } from "@/services/utils/helpers/alerts";
import type { RoleType } from "@/services/types/enums";
import type {
  AdminPlatformContact,
  BusinessSettings,
  InventorySettings,
  PharmacyProfile,
  PlatformSettings,
  WhatsappSettings,
} from "@/services/types/settings_interface";

const COMPONENTS = {
  input: AppInput,
  select: AppSelectOptions,
  checkbox: AppCheckbox,
  textarea: AppTextarea,
};

export default function SettingsView({
  role,
  pharmacyProfile,
  business,
  inventory,
  whatsapp,
  platform,
  platformContact,
}: {
  role: RoleType;
  pharmacyProfile?: PharmacyProfile | null;
  business?: BusinessSettings | null;
  inventory?: InventorySettings | null;
  whatsapp?: WhatsappSettings | null;
  platform?: PlatformSettings | null;
  platformContact?: AdminPlatformContact | null;
}) {
  const { t, locale } = useT();
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const userProfile = useAppSelector((s) => s.user.profile);
  const forecastWriteAccess = useSubscriptionFeature("inventoryForecasting", {
    requireWrite: true,
  });
  const isOwner = role === "owner";
  const isSuperAdmin = role === "super_admin";
  const canEditProfile =
    isOwner || Boolean(userProfile?.permissions?.canManageSettings);

  const requestedTab = searchParams?.get("tab");
  const initialTab =
    isOwner && requestedTab === "workspace"
      ? "workspace"
      : isSuperAdmin
        ? "platform"
        : "profile";

  const [tab, setTab] = useState<
    | "profile"
    | "account"
    | "appearance"
    | "workspace"
    | "whatsapp"
    | "business"
    | "inventory"
    | "platform"
    | "platformContact"
  >(initialTab);
  const [pending, startTransition] = useTransition();

  const pwSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Auth.changePasswordSchema(t),
    [t],
  );
  const waSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Pharmacy.whatsappSettingsSchema(t),
    [t],
  );
  const bizSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Pharmacy.businessSettingsSchema(t),
    [t],
  );
  const invSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Pharmacy.inventorySettingsSchema(t),
    [t],
  );
  const platSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Admin.platformSettingsSchema(t),
    [t],
  );

  const persistPrefs = (
    nextLang: "ar" | "en",
    nextTheme: "light" | "dark" | "system",
  ) => {
    setTheme(nextTheme);
    startTransition(async () => {
      await setLocaleAction(nextLang);
      await updateProfileAction({
        preferences: { language: nextLang, theme: nextTheme },
      }).catch(() => {});
      notify.success(t("app.savedSuccess"));
      router.refresh();
    });
  };

  const onChangePassword = async (values: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) => {
    const res = await changePasswordAction(values);
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("app.updatedSuccess"));
  };

  const onSaveWhatsapp = async (values: any) => {
    const res = await updateWhatsappSettingsAction({
      ...values,
      whatsappPhone: values.whatsappPhone?.trim() || undefined,
    });
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("app.savedSuccess"));
  };

  const onSaveBusiness = async (values: any) => {
    const res = await updateBusinessSettingsAction({
      businessName: values.businessName.trim(),
      businessPhone: values.businessPhone?.trim() || undefined,
      businessAddress: values.businessAddress?.trim() || undefined,
      currency: values.currency.trim(),
      timezone: values.timezone.trim(),
      receiptHeader: values.receiptHeader?.trim() || undefined,
      receiptFooter: values.receiptFooter?.trim() || undefined,
      ...(values.shiftLateGraceMinutes !== undefined &&
      values.shiftLateGraceMinutes !== ""
        ? { shiftLateGraceMinutes: Number(values.shiftLateGraceMinutes) }
        : {}),
    });
    if (!res.ok) return notify.apiError(res.error);
    if (res.data?.data) {
      dispatch(setPharmacyProfile(res.data.data as PharmacyProfile));
    }
    notify.success(t("app.savedSuccess"));
    router.refresh();
  };

  const onSaveInventory = async (values: any) => {
    const parsedDays = String(values.expiryAlertDaysText ?? "")
      .split(",")
      .map((x) => Number(x.trim()))
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= 365);

    const maxDiscBps = values.defaultMaxDiscountPct
      ? parseRateBps(values.defaultMaxDiscountPct)
      : undefined;

    const res = await updateInventorySettingsAction({
      slowStockDays: Number(values.slowStockDays),
      ...(parsedDays.length ? { expiryAlertDays: parsedDays } : {}),
      ...(values.posNearExpiryAlertDays !== undefined &&
      values.posNearExpiryAlertDays !== ""
        ? { posNearExpiryAlertDays: Number(values.posNearExpiryAlertDays) }
        : {}),
      ...(maxDiscBps !== undefined && maxDiscBps !== null
        ? { defaultMaxDiscountBps: maxDiscBps }
        : {}),
      allowAnonymousReturns: Boolean(values.allowAnonymousReturns),
      ...(forecastWriteAccess.allowed
        ? {
            forecasting: {
              analysisPeriodDays: Number(values.analysisPeriodDays),
              criticalDays: Number(values.criticalDays),
              warningDays: Number(values.warningDays),
              approachingLowDays: Number(values.approachingLowDays),
              defaultLeadTimeDays:
                values.defaultLeadTimeDays !== undefined &&
                String(values.defaultLeadTimeDays).trim() !== ""
                  ? Number(values.defaultLeadTimeDays)
                  : null,
              defaultSafetyStockDays: Number(values.defaultSafetyStockDays),
              defaultReorderCoverageDays: Number(
                values.defaultReorderCoverageDays,
              ),
            },
          }
        : {}),
    });
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("app.savedSuccess"));
  };

  const onSavePlatform = async (values: any) => {
    const res = await updatePlatformSettingsAction({
      businessName: values.businessName.trim(),
      currency: values.currency.trim(),
      timezone: values.timezone.trim(),
      subscriptionGraceDays: Number(values.subscriptionGraceDays),
      ocrGloballyEnabled: Boolean(values.ocrGloballyEnabled),
      whatsappGloballyEnabled: Boolean(values.whatsappGloballyEnabled),
    });
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("app.savedSuccess"));
    router.refresh();
  };

  const tabs: Array<{ value: typeof tab; label: string }> = [
    ...(isSuperAdmin
      ? [
          { value: "platform" as const, label: t("settings.platform") },
          {
            value: "platformContact" as const,
            label: t("platformContact.tabLabel"),
          },
        ]
      : [{ value: "profile" as const, label: t("settings.pharmacyProfile") }]),
    { value: "account", label: t("settings.account") },
    { value: "appearance", label: t("settings.appearance") },
    ...(isOwner
      ? [
          { value: "workspace" as const, label: t("workspace.tabLabel") },
          { value: "whatsapp" as const, label: t("settings.notifications") },
          { value: "business" as const, label: t("settings.business") },
          { value: "inventory" as const, label: t("settings.inventory") },
        ]
      : []),
  ];

  return (
    <div className="space-y-3.5 p-3 lg:p-4">
      <SegmentedTabs value={tab} onChange={setTab} options={tabs} />

      {tab === "profile" && !isSuperAdmin && (
        <PharmacyProfilePanel
          initialProfile={pharmacyProfile ?? null}
          canEdit={canEditProfile}
        />
      )}

      {tab === "workspace" && isOwner && <WorkspaceCustomizationPanel />}

      {tab === "account" && (
        <div className="max-w-lg rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h3 className="mb-4 text-base font-bold">
            {t("profile.passwordTab")}
          </h3>
          <AppForm
            schema={pwSchema}
            defaultValues={{
              currentPassword: "",
              newPassword: "",
              confirmPassword: "",
            }}
            components={COMPONENTS}
            buttonText={t("app.save")}
            onSubmit={onChangePassword}
            layoutClassName="space-y-3"
            fields={[
              {
                name: "currentPassword",
                type: "input",
                label: t("auth.currentPassword"),
                props: {
                  type: "password",
                  dir: "ltr",
                  icon: <FiLock className="size-4" />,
                },
              },
              {
                name: "newPassword",
                type: "input",
                label: t("auth.newPassword"),
                props: {
                  type: "password",
                  dir: "ltr",
                  icon: <FiLock className="size-4" />,
                },
              },
              {
                name: "confirmPassword",
                type: "input",
                label: t("auth.confirmPassword"),
                props: {
                  type: "password",
                  dir: "ltr",
                  icon: <FiLock className="size-4" />,
                },
              },
            ]}
          />
        </div>
      )}

      {tab === "appearance" && (
        <div className="grid max-w-3xl grid-cols-1 gap-6 md:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h3 className="text-base font-bold">{t("settings.appearance")}</h3>
            <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-3">
              {(
                [
                  ["light", FiSun, t("theme.light")],
                  ["dark", FiMoon, t("theme.dark")],
                  ["system", FiMonitor, t("theme.system")],
                ] as const
              ).map(([mode, Icon, label]) => (
                <AppButton
                  key={mode}
                  variant={theme === mode ? "default" : "outline"}
                  onClick={() => persistPrefs(locale, mode)}
                  className="h-auto flex-col py-3"
                >
                  <Icon className="size-4" />
                  <span className="text-xs">{label}</span>
                </AppButton>
              ))}
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h3 className="flex items-center gap-2 text-base font-bold">
              <FiGlobe className="size-4" />
              {t("nav.language")}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <AppButton
                variant={locale === "ar" ? "default" : "outline"}
                onClick={() =>
                  persistPrefs("ar", (theme as "light" | "dark" | "system") || "system")
                }
              >
                العربية (RTL)
              </AppButton>
              <AppButton
                variant={locale === "en" ? "default" : "outline"}
                onClick={() =>
                  persistPrefs("en", (theme as "light" | "dark" | "system") || "system")
                }
              >
                English (LTR)
              </AppButton>
            </div>
          </div>
        </div>
      )}

      {tab === "whatsapp" && isOwner && whatsapp && (
        <div className="max-w-2xl space-y-5 rounded-2xl border border-border bg-card p-6 shadow-sm">
          <AppForm
            schema={waSchema}
            defaultValues={{
              inAppEnabled: whatsapp.inAppEnabled ?? true,
              lowStockAlerts: whatsapp.lowStockAlerts ?? true,
              expiryAlerts: whatsapp.expiryAlerts ?? true,
              deadStockAlerts: whatsapp.deadStockAlerts ?? true,
              handoverDiscrepancyAlerts:
                whatsapp.handoverDiscrepancyAlerts ?? true,
              subscriptionAlerts: whatsapp.subscriptionAlerts ?? true,
              shiftLateAlerts: whatsapp.shiftLateAlerts ?? true,
              deliveryAlerts: whatsapp.deliveryAlerts ?? true,
              payrollApprovalAlerts: whatsapp.payrollApprovalAlerts ?? true,
              whatsappEnabled: Boolean(whatsapp.whatsappEnabled),
              whatsappPhone: whatsapp.whatsappPhone ?? "",
              whatsappFrequency: whatsapp.whatsappFrequency ?? "weekly",
              whatsappDeadStockEnabled:
                whatsapp.whatsappDeadStockEnabled ?? true,
              whatsappInventoryAlertsEnabled:
                whatsapp.whatsappInventoryAlertsEnabled ?? true,
              whatsappSubscriptionAlertsEnabled:
                whatsapp.whatsappSubscriptionAlertsEnabled ?? true,
            }}
            components={COMPONENTS}
            buttonText={t("app.save")}
            onSubmit={onSaveWhatsapp}
            layoutClassName="grid grid-cols-1 gap-3 sm:grid-cols-2"
            fields={[
              {
                name: "whatsappEnabled",
                type: "checkbox",
                wrapperClassName: "sm:col-span-2",
                props: { label: t("settings.whatsappEnable") },
              },
              {
                name: "whatsappPhone",
                type: "input",
                label: t("settings.whatsappPhone"),
                props: { dir: "ltr", placeholder: "+201001234567" },
              },
              {
                name: "whatsappFrequency",
                type: "select",
                label: t("settings.whatsappFreq"),
                props: {
                  options: [
                    { value: "daily", label: t("settings.daily") },
                    { value: "weekly", label: t("settings.weekly") },
                  ],
                },
              },
              {
                name: "whatsappDeadStockEnabled",
                type: "checkbox",
                props: { label: t("settings.whatsappDeadStock") },
              },
              {
                name: "whatsappInventoryAlertsEnabled",
                type: "checkbox",
                props: { label: t("settings.whatsappInventory") },
              },
              {
                name: "whatsappSubscriptionAlertsEnabled",
                type: "checkbox",
                props: { label: t("settings.whatsappSubscription") },
              },
              {
                name: "inAppEnabled",
                type: "checkbox",
                props: { label: t("settings.inAppEnabled") },
              },
              {
                name: "lowStockAlerts",
                type: "checkbox",
                props: { label: t("settings.lowStockAlerts") },
              },
              {
                name: "expiryAlerts",
                type: "checkbox",
                props: { label: t("settings.expiryAlerts") },
              },
              {
                name: "deadStockAlerts",
                type: "checkbox",
                props: { label: t("settings.deadStockAlerts") },
              },
              {
                name: "handoverDiscrepancyAlerts",
                type: "checkbox",
                props: { label: t("settings.handoverAlerts") },
              },
              {
                name: "subscriptionAlerts",
                type: "checkbox",
                props: { label: t("settings.subscriptionAlerts") },
              },
              {
                name: "shiftLateAlerts",
                type: "checkbox",
                props: { label: t("settings.shiftLateAlerts") },
              },
              {
                name: "deliveryAlerts",
                type: "checkbox",
                props: { label: t("settings.deliveryAlerts") },
              },
              {
                name: "payrollApprovalAlerts",
                type: "checkbox",
                props: { label: t("settings.payrollApprovalAlerts") },
              },
            ]}
          />

          <div className="flex flex-wrap gap-2 border-t border-border pt-4">
            <AppButton
              variant="outline"
              loading={pending}
              onClick={() =>
                startTransition(async () => {
                  const res = await sendTestWhatsappAction();
                  if (res.ok) notify.success(t("settings.sendTest"));
                  else notify.apiError(res.error);
                })
              }
            >
              <FiSend className="size-4" />
              {t("settings.sendTest")}
            </AppButton>
            <AppButton
              variant="outline"
              loading={pending}
              onClick={() =>
                startTransition(async () => {
                  const res = await sendDeadStockNowAction();
                  if (res.ok) notify.success(t("settings.sendDeadStockNow"));
                  else notify.apiError(res.error);
                })
              }
            >
              {t("settings.sendDeadStockNow")}
            </AppButton>
          </div>
        </div>
      )}

      {tab === "business" && isOwner && business && (
        <div className="max-w-xl rounded-2xl border border-border bg-card p-6 shadow-sm">
          <AppForm
            schema={bizSchema}
            defaultValues={{
              businessName: business.businessName ?? "",
              businessPhone: business.businessPhone ?? "",
              businessAddress: business.businessAddress ?? "",
              currency: business.currency ?? "EGP",
              timezone: business.timezone ?? "Africa/Cairo",
              receiptHeader: business.receiptHeader ?? "",
              receiptFooter: business.receiptFooter ?? "",
              shiftLateGraceMinutes: String(business.shiftLateGraceMinutes ?? 15),
            }}
            components={COMPONENTS}
            buttonText={t("app.save")}
            onSubmit={onSaveBusiness}
            layoutClassName="grid grid-cols-1 gap-3 sm:grid-cols-2"
            fields={[
              {
                name: "businessName",
                type: "input",
                label: t("settings.businessName"),
                wrapperClassName: "sm:col-span-2",
              },
              {
                name: "businessPhone",
                type: "input",
                label: t("settings.businessPhone"),
                props: { dir: "ltr" },
              },
              {
                name: "businessAddress",
                type: "input",
                label: t("settings.businessAddress"),
              },
              {
                name: "currency",
                type: "input",
                label: t("settings.currency"),
                props: { dir: "ltr" },
              },
              {
                name: "timezone",
                type: "input",
                label: t("settings.timezone"),
                props: { dir: "ltr" },
              },
              {
                name: "shiftLateGraceMinutes",
                type: "input",
                label: t("settings.shiftLateGraceMinutes"),
                props: { type: "number", dir: "ltr", min: 0, max: 120 },
              },
              {
                name: "receiptHeader",
                type: "textarea",
                label: t("branch.receiptHeader"),
                wrapperClassName: "sm:col-span-2",
              },
              {
                name: "receiptFooter",
                type: "textarea",
                label: t("branch.receiptFooter"),
                wrapperClassName: "sm:col-span-2",
              },
            ]}
          />
        </div>
      )}

      {tab === "inventory" && isOwner && inventory && (
        <div className="max-w-2xl space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div>
            <h3 className="text-sm font-bold text-foreground">
              {t("settings.forecastingTitle")}
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {t("settings.forecastingHint")}
            </p>
          </div>
          {!forecastWriteAccess.allowed && (
            <FeatureUpgradeNotice
              title={t("subscription.featureForecasting")}
              reason={forecastWriteAccess.reason}
              isOwner={isOwner}
              compact
            />
          )}
          <AppForm
            schema={invSchema}
            defaultValues={{
              analysisPeriodDays: String(
                inventory.forecasting?.analysisPeriodDays ?? 90,
              ),
              criticalDays: String(inventory.forecasting?.criticalDays ?? 6),
              warningDays: String(inventory.forecasting?.warningDays ?? 14),
              approachingLowDays: String(
                inventory.forecasting?.approachingLowDays ?? 30,
              ),
              defaultLeadTimeDays:
                inventory.forecasting?.defaultLeadTimeDays != null
                  ? String(inventory.forecasting.defaultLeadTimeDays)
                  : "",
              defaultSafetyStockDays: String(
                inventory.forecasting?.defaultSafetyStockDays ?? 7,
              ),
              defaultReorderCoverageDays: String(
                inventory.forecasting?.defaultReorderCoverageDays ?? 30,
              ),
              slowStockDays: String(inventory.slowStockDays ?? 60),
              expiryAlertDaysText: (
                inventory.expiryAlertDays ?? [30, 60, 90]
              ).join(", "),
              posNearExpiryAlertDays: String(
                inventory.posNearExpiryAlertDays ?? 90,
              ),
              defaultMaxDiscountPct: formatRate(
                inventory.defaultMaxDiscountBps ?? 1000,
              ),
              allowAnonymousReturns: inventory.allowAnonymousReturns ?? true,
            }}
            components={COMPONENTS}
            buttonText={t("app.save")}
            onSubmit={onSaveInventory}
            layoutClassName="grid grid-cols-1 gap-3 sm:grid-cols-2"
            fields={[
              ...(forecastWriteAccess.allowed
                ? [
                    {
                      name: "criticalDays",
                      type: "input" as const,
                      label: t("settings.criticalDays"),
                      props: { type: "number", dir: "ltr", min: 1, max: 363 },
                    },
                    {
                      name: "warningDays",
                      type: "input" as const,
                      label: t("settings.warningDays"),
                      props: { type: "number", dir: "ltr", min: 2, max: 364 },
                    },
                    {
                      name: "approachingLowDays",
                      type: "input" as const,
                      label: t("settings.approachingLowDays"),
                      props: { type: "number", dir: "ltr", min: 3, max: 365 },
                    },
                    {
                      name: "analysisPeriodDays",
                      type: "input" as const,
                      label: t("settings.analysisPeriodDays"),
                      props: { type: "number", dir: "ltr", min: 30, max: 180 },
                    },
                    {
                      name: "defaultLeadTimeDays",
                      type: "input" as const,
                      label: t("settings.defaultLeadTimeDays"),
                      props: {
                        type: "number",
                        dir: "ltr",
                        min: 0,
                        max: 180,
                        placeholder: "7",
                      },
                    },
                    {
                      name: "defaultSafetyStockDays",
                      type: "input" as const,
                      label: t("settings.defaultSafetyStockDays"),
                      props: { type: "number", dir: "ltr", min: 0, max: 180 },
                    },
                    {
                      name: "defaultReorderCoverageDays",
                      type: "input" as const,
                      label: t("settings.defaultReorderCoverageDays"),
                      props: { type: "number", dir: "ltr", min: 7, max: 365 },
                    },
                  ]
                : []),
              {
                name: "slowStockDays",
                type: "input",
                label: t("settings.slowStockDays"),
                props: { type: "number", dir: "ltr" },
              },
              {
                name: "expiryAlertDaysText",
                type: "input",
                label: t("settings.expiryAlertDays"),
                props: { dir: "ltr" },
              },
              {
                name: "posNearExpiryAlertDays",
                type: "input",
                label: t("settings.posNearExpiryAlertDays"),
                props: { type: "number", dir: "ltr", min: 1, max: 365 },
              },
              {
                name: "defaultMaxDiscountPct",
                type: "input",
                label: t("settings.defaultMaxDiscountPct"),
                props: { dir: "ltr", placeholder: "10.00" },
              },
              {
                name: "allowAnonymousReturns",
                type: "checkbox",
                props: { label: t("settings.allowAnonymousReturns") },
                wrapperClassName: "sm:col-span-2",
              },
            ]}
          />
        </div>
      )}

      {tab === "platform" && isSuperAdmin && platform && (
        <div className="max-w-xl rounded-2xl border border-border bg-card p-6 shadow-sm">
          <AppForm
            schema={platSchema}
            defaultValues={{
              businessName: platform.businessName ?? "Newlife Pharmacy",
              currency: platform.currency ?? "EGP",
              timezone: platform.timezone ?? "Africa/Cairo",
              subscriptionGraceDays: String(platform.subscriptionGraceDays ?? 7),
              ocrGloballyEnabled: platform.ocrGloballyEnabled ?? true,
              whatsappGloballyEnabled: platform.whatsappGloballyEnabled ?? true,
            }}
            components={COMPONENTS}
            buttonText={t("app.save")}
            onSubmit={onSavePlatform}
            layoutClassName="grid grid-cols-1 gap-3 sm:grid-cols-2"
            fields={[
              {
                name: "businessName",
                type: "input",
                label: t("settings.businessName"),
                wrapperClassName: "sm:col-span-2",
              },
              {
                name: "currency",
                type: "input",
                label: t("settings.currency"),
                props: { dir: "ltr" },
              },
              {
                name: "timezone",
                type: "input",
                label: t("settings.timezone"),
                props: { dir: "ltr" },
              },
              {
                name: "subscriptionGraceDays",
                type: "input",
                label: t("settings.graceDays"),
                wrapperClassName: "sm:col-span-2",
                props: { type: "number", dir: "ltr" },
              },
              {
                name: "ocrGloballyEnabled",
                type: "checkbox",
                wrapperClassName: "sm:col-span-2",
                props: { label: t("settings.ocrGlobal") },
              },
              {
                name: "whatsappGloballyEnabled",
                type: "checkbox",
                wrapperClassName: "sm:col-span-2",
                props: { label: t("settings.whatsappGlobal") },
              },
            ]}
          />
        </div>
      )}

      {tab === "platformContact" && isSuperAdmin && platformContact && (
        <PlatformContactSettingsPanel initial={platformContact} />
      )}
    </div>
  );
}
