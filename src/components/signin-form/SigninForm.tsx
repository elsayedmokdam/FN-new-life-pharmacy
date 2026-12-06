"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { getSession, signIn } from "next-auth/react";
import { FiArrowLeft, FiKey, FiLock, FiMail, FiRefreshCw } from "react-icons/fi";
import AuthLayout from "@/components/shared/auth-layout/AuthLayout";
import AppForm from "@/components/shared/app-form/AppForm";
import AppInput from "@/components/shared/app-input/AppInput";
import AppButton from "@/components/shared/app-button/AppButton";
import PlatformContactCard from "@/components/shared/platform-contact/PlatformContactCard";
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
  const { t } = useT();
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl");

  const [challenge, setChallenge] = useState<OtpChallengePayload | null>(null);
  const [resending, setResending] = useState(false);
  const cooldown = useCooldown(60);

  const loginSchema = useMemo(() => $SCHEMAS_REPOSITORY.Auth.loginSchema(t), [t]);
  const otpSchema = useMemo(() => $SCHEMAS_REPOSITORY.Auth.otpSchema(t), [t]);

  const navigateAfterLogin = async () => {
    const session = await getSession();
    const fallback = roleHome(session?.user?.role);
    const target = callbackUrl ? safeRedirect(callbackUrl, fallback) : fallback;
    router.push(target);
    window.location.reload();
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
    if (!challenge || cooldown.active) return;
    setResending(true);
    const res = await resendOtpAction({ challengeId: challenge.challengeId });
    setResending(false);
    if (!res.ok) return notify.apiError(res.error);
    setChallenge(res.data.data);
    cooldown.start();
    notify.success(t("auth.otpResent"));
  };

  if (challenge) {
    return (
      <AuthLayout
        title={t("auth.verifyOtpTitle")}
        subtitle={`${t("auth.verifyOtpSubtitle")} (${challenge.email})`}
      >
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
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={t("auth.loginTitle")}
      subtitle={t("auth.loginSubtitle")}
    >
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
        <div className="mt-2 text-end">
          <Link
            href="/forgot-password"
            className="text-xs font-semibold text-main-color hover:underline"
          >
            {t("auth.forgotPassword")}
          </Link>
        </div>
      </AppForm>
      <PlatformContactCard
        publicSignIn
        variant="compact"
        className="mt-5"
      />
    </AuthLayout>
  );
}
