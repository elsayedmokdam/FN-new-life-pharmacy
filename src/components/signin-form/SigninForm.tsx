"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { getSession, signIn } from "next-auth/react";
import {
  FiActivity,
  FiArrowLeft,
  FiBarChart2,
  FiCheckCircle,
  FiHeadphones,
  FiKey,
  FiLayers,
  FiLock,
  FiMail,
  FiRefreshCw,
  FiShield,
} from "react-icons/fi";
import AppForm from "@/components/shared/app-form/AppForm";
import AppInput from "@/components/shared/app-input/AppInput";
import AppButton from "@/components/shared/app-button/AppButton";
import PlatformContactCard from "@/components/shared/platform-contact/PlatformContactCard";
import PublicServicesShowcase from "@/components/platform-services/PublicServicesShowcase";
import { useT } from "@/i18n/LocaleProvider";
import { useCooldown } from "@/hooks/useCooldown";
import $SCHEMAS_REPOSITORY from "@/schemas/schemas.repo";
import { resendOtpAction } from "@/services/actions/auth.action";
import { notify } from "@/services/utils/helpers/alerts";
import { safeRedirect } from "@/services/utils/helpers/safeRedirect";
import { roleHome } from "@/lib/roleHome";
import type { OtpChallengePayload } from "@/services/types/auth_interface";

const COMPONENTS = { input: AppInput };

export default function SigninForm() {
  const { t, locale, dir } = useT();
  const isAr = locale === "ar";
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl");

  const [challenge, setChallenge] = useState<OtpChallengePayload | null>(null);
  const [resending, setResending] = useState(false);
  const cooldown = useCooldown(60);

  const loginSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Auth.loginSchema(t),
    [t],
  );
  const otpSchema = useMemo(() => $SCHEMAS_REPOSITORY.Auth.otpSchema(t), [t]);

  const features = useMemo(
    () =>
      isAr
        ? [
            {
              icon: FiActivity,
              title: "نقطة بيع سريعة بالباركود والذكاء الاصطناعي",
              desc: "بيع بالعلبة أو الشريط مع تنبيهات فورية للصلاحية والبدائل.",
            },
            {
              icon: FiLayers,
              title: "إدارة شاملة للمخزون والفروع",
              desc: "متابعة الأرصدة، فواتير الموردين، والتحويلات بين الفروع لحظياً.",
            },
            {
              icon: FiBarChart2,
              title: "تقارير مالية وورديات دقيقة",
              desc: "حسابات العملاء، الدليفري، وصافي الأرباح في لوحة تحكم واحدة.",
            },
          ]
        : [
            {
              icon: FiActivity,
              title: "Fast Barcode & AI-Assisted POS",
              desc: "Sell by pack or strip with instant expiry and alternative alerts.",
            },
            {
              icon: FiLayers,
              title: "Multi-Branch & Inventory Control",
              desc: "Real-time stock tracking, supplier invoices, and branch transfers.",
            },
            {
              icon: FiBarChart2,
              title: "Accurate Financial & Shift Reports",
              desc: "Customer ledgers, delivery tracking, and net profit analytics.",
            },
          ],
    [isAr],
  );

  const navigateAfterLogin = async () => {
    const session = await getSession();
    const fallback = roleHome(session?.user?.role);
    const target = callbackUrl ? safeRedirect(callbackUrl, fallback) : fallback;
    // Full navigation ensures fresh server session & middleware state without racing router.push + reload
    window.location.assign(target);
  };

  const handlePasswordSubmit = async (values: {
    email: string;
    password: string;
  }) => {
    const res = await signIn("credentials", {
      email: values.email.trim(),
      password: values.password,
      redirect: false,
    });

    if (res?.error) {
      if (res.error.startsWith("MFA_REQUIRED:")) {
        try {
          const parsed = JSON.parse(
            res.error.slice("MFA_REQUIRED:".length),
          ) as OtpChallengePayload;
          setChallenge(parsed);
          cooldown.start();
          return;
        } catch {
          /* fall through */
        }
      }
      notify.error(res.error);
      return;
    }

    await navigateAfterLogin();
  };

  const handleOtpSubmit = async (values: { otp: string }) => {
    if (!challenge) return;
    const res = await signIn("credentials", {
      challengeId: challenge.challengeId,
      otp: values.otp.trim(),
      redirect: false,
    });

    if (res?.error) {
      notify.error(res.error);
      return;
    }

    await navigateAfterLogin();
  };

  const handleResend = async () => {
    if (!challenge || cooldown.active || resending) return;
    setResending(true);
    try {
      const res = await resendOtpAction({ challengeId: challenge.challengeId });
      if (!res.ok) return notify.apiError(res.error);
      setChallenge(res.data.data);
      cooldown.start();
      notify.success(t("auth.otpResent"));
    } catch {
      notify.error(t("app.error"));
    } finally {
      setResending(false);
    }
  };

  return (
    <div
      dir={dir}
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-8 sm:px-6 lg:px-8"
    >
      {/* Subtle Background Accents */}
      <div className="pointer-events-none absolute -top-28 start-1/4 size-96 rounded-full bg-main-color/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 end-1/4 size-96 rounded-full bg-main-color/10 blur-3xl" />

      <div className="relative z-10 flex w-full max-w-6xl flex-col gap-6">
        <div className="grid w-full grid-cols-1 overflow-hidden rounded-3xl border border-border bg-card shadow-xl lg:grid-cols-12">
        {/* Form Column (Sign In / OTP) */}
        <div className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-5">
          {challenge ? (
            <div className="space-y-6">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-main-color/15 px-3 py-1 text-xs font-bold text-main-color">
                  <FiShield className="size-3.5" />
                  {isAr ? "التحقق بخطوتين" : "Two-Factor Verification"}
                </span>
                <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
                  {t("auth.verifyOtpTitle")}
                </h1>
                <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {t("auth.verifyOtpSubtitle")}{" "}
                  <span
                    className="font-mono font-semibold text-foreground"
                    dir="ltr"
                  >
                    ({challenge.email})
                  </span>
                </p>
              </div>

              <AppForm
                key="otp-step"
                schema={otpSchema}
                defaultValues={{ otp: "" }}
                components={COMPONENTS}
                buttonText={t("auth.verify")}
                onSubmit={handleOtpSubmit}
                fields={[
                  {
                    name: "otp",
                    type: "input",
                    label: t("auth.otpCode"),
                    placeholder: "123456",
                    props: {
                      dir: "ltr",
                      inputMode: "numeric",
                      maxLength: 6,
                      icon: <FiKey className="size-4" />,
                    },
                  },
                ]}
              >
                <div className="mt-4 flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setChallenge(null)}
                    className="inline-flex cursor-pointer items-center gap-1 font-semibold text-muted-foreground hover:text-foreground"
                  >
                    <FiArrowLeft className="size-3.5 rtl:rotate-180" />
                    {t("auth.backToLogin")}
                  </button>

                  <AppButton
                    type="button"
                    variant="ghost"
                    size="sm"
                    loading={resending}
                    disabled={cooldown.active}
                    onClick={handleResend}
                  >
                    <FiRefreshCw className="size-3.5" />
                    {cooldown.active
                      ? t("auth.resendIn", { seconds: cooldown.remaining })
                      : t("auth.resendOtp")}
                  </AppButton>
                </div>
              </AppForm>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-main-color/15 px-3 py-1 text-xs font-bold text-main-color">
                  <FiShield className="size-3.5" />
                  {isAr ? "بوابة الدخول الآمنة" : "Secure Access Portal"}
                </span>
                <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                  {t("auth.loginTitle")}
                </h1>
                <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {t("auth.loginSubtitle")}
                </p>
              </div>

              <AppForm
                key="login-step"
                schema={loginSchema}
                defaultValues={{ email: "", password: "" }}
                components={COMPONENTS}
                buttonText={t("auth.signIn")}
                onSubmit={handlePasswordSubmit}
                layoutClassName="space-y-4"
                fields={[
                  {
                    name: "email",
                    type: "input",
                    label: t("auth.email"),
                    placeholder: "admin@newlifepharmacy.com",
                    props: {
                      type: "email",
                      dir: "ltr",
                      autoComplete: "email",
                      icon: <FiMail className="size-4" />,
                    },
                  },
                  {
                    name: "password",
                    type: "input",
                    label: t("auth.password"),
                    placeholder: "••••••••",
                    props: {
                      type: "password",
                      dir: "ltr",
                      autoComplete: "current-password",
                      icon: <FiLock className="size-4" />,
                    },
                  },
                ]}
              >
                <div className="mt-2 flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">
                    {isAr ? "جلسة محمية ومشفرة" : "Encrypted session"}
                  </span>
                  <Link
                    href="/forgot-password"
                    className="font-semibold text-main-color hover:underline"
                  >
                    {t("auth.forgotPassword")}
                  </Link>
                </div>
              </AppForm>
            </div>
          )}
        </div>

        {/* Showcase & Super Admin Subscription Column */}
        <div className="flex flex-col justify-between border-t border-border bg-gradient-to-br from-main-color/[0.08] via-muted/40 to-accent/30 p-6 sm:p-10 lg:col-span-7 lg:border-s lg:border-t-0">
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-main-color/30 bg-card/90 px-3 py-1 text-xs font-extrabold text-main-color shadow-2xs">
                {t("app.name")}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                <FiCheckCircle className="size-3.5 shrink-0" />
                {isAr ? "تفعيل فوري للصيدليات" : "Instant Pharmacy Onboarding"}
              </span>
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-extrabold leading-snug tracking-tight text-foreground sm:text-2xl">
                {isAr
                  ? "نظام إدارة الصيدليات المتكامل — تحكم كامل في مبيعاتك ومخزونك"
                  : "All-in-One Pharmacy Management System — Complete Control Over Sales & Stock"}
              </h2>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {isAr
                  ? "منصة سحابية مصممة خصيصاً لإدارة الصيدليات وسلاسل الفروع بأعلى سرعة ودقة، مع دعم الذكاء الاصطناعي وتقارير لحظية."
                  : "A cloud platform purpose-built for single pharmacies and multi-branch chains with speed, accuracy, AI tools, and real-time analytics."}
              </p>
            </div>

            {/* Platform Features List */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {features.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-2xl border border-border/70 bg-card/85 p-3.5 shadow-2xs backdrop-blur-xs transition hover:border-main-color/40"
                  >
                    <div className="mb-2 flex size-8 items-center justify-center rounded-xl bg-main-color/15 text-main-color">
                      <Icon className="size-4" />
                    </div>
                    <h3 className="text-xs font-bold leading-snug text-foreground">
                      {feat.title}
                    </h3>
                    <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                      {feat.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Super Admin Direct Contact & Subscription Box */}
          <div className="mt-6 space-y-3 rounded-2xl border border-main-color/30 bg-card/95 p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-main-color text-white shadow-xs">
                  <FiHeadphones className="size-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-foreground">
                    {isAr
                      ? "تواصل مع إدارة المنصة للاشتراك وتفعيل حسابك"
                      : "Contact Platform Admin to Subscribe & Activate"}
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    {isAr
                      ? "تواصل مباشر مع الـ Super Admin لإنشاء حساب صيدليتك واختيار الباقة المناسبة"
                      : "Reach out directly to the Super Admin to set up your pharmacy and choose a plan"}
                  </p>
                </div>
              </div>
            </div>

            <PlatformContactCard
              publicSignIn
              className="border-border/70 bg-muted/30"
            />
          </div>
        </div>
      </div>

        {!challenge && <PublicServicesShowcase />}
      </div>
    </div>
  );
}
