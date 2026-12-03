"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiArrowLeft, FiKey, FiLock, FiMail, FiRefreshCw } from "react-icons/fi";
import AuthLayout from "@/components/shared/auth-layout/AuthLayout";
import AppForm from "@/components/shared/app-form/AppForm";
import AppInput from "@/components/shared/app-input/AppInput";
import AppButton from "@/components/shared/app-button/AppButton";
import { useT } from "@/i18n/LocaleProvider";
import { useCooldown } from "@/hooks/useCooldown";
import $SCHEMAS_REPOSITORY from "@/schemas/schemas.repo";
import {
  forgotPasswordAction,
  resendPasswordResetOtpAction,
  resetPasswordAction,
  verifyPasswordResetOtpAction,
} from "@/services/actions/auth.action";
import { notify } from "@/services/utils/helpers/alerts";

const COMPONENTS = { input: AppInput };

export default function ForgotPasswordForm() {
  const { t } = useT();
  const router = useRouter();
  const [step, setStep] = useState<"email" | "otp" | "reset">("email");
  const [challengeId, setChallengeId] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [resending, setResending] = useState(false);
  const cooldown = useCooldown(60);

  const emailSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Auth.forgotPasswordSchema(t),
    [t],
  );
  const otpSchema = useMemo(() => $SCHEMAS_REPOSITORY.Auth.otpSchema(t), [t]);
  const resetSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Auth.resetPasswordSchema(t),
    [t],
  );

  const onEmailSubmit = async (values: { email: string }) => {
    const res = await forgotPasswordAction({ email: values.email.trim() });
    if (!res.ok) return notify.apiError(res.error);
    setChallengeId(res.data.data.challengeId);
    setStep("otp");
    cooldown.start();
  };

  const onOtpSubmit = async (values: { otp: string }) => {
    const res = await verifyPasswordResetOtpAction({
      challengeId,
      otp: values.otp.trim(),
    });
    if (!res.ok) return notify.apiError(res.error);
    setResetToken(res.data.data.resetToken);
    setStep("reset");
  };

  const onResend = async () => {
    if (!challengeId || cooldown.active) return;
    setResending(true);
    const res = await resendPasswordResetOtpAction({ challengeId });
    setResending(false);
    if (!res.ok) return notify.apiError(res.error);
    cooldown.start();
    notify.success(t("auth.otpResent"));
  };

  const onResetSubmit = async (values: {
    newPassword: string;
    confirmPassword: string;
  }) => {
    const res = await resetPasswordAction({
      challengeId,
      resetToken,
      newPassword: values.newPassword,
      confirmPassword: values.confirmPassword,
    });
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("auth.passwordResetSuccess"));
    router.push("/signin");
  };

  return (
    <AuthLayout
      title={t("auth.forgotTitle")}
      subtitle={t("auth.forgotSubtitle")}
    >
      {step === "email" && (
        <AppForm
          key="fp-email"
          schema={emailSchema}
          defaultValues={{ email: "" }}
          components={COMPONENTS}
          buttonText={t("auth.sendResetCode")}
          onSubmit={onEmailSubmit}
          fields={[
            {
              name: "email",
              type: "input",
              label: t("auth.email"),
              placeholder: "user@pharmacy.com",
              props: {
                type: "email",
                dir: "ltr",
                icon: <FiMail className="size-4" />,
              },
            },
          ]}
        />
      )}

      {step === "otp" && (
        <AppForm
          key="fp-otp"
          schema={otpSchema}
          defaultValues={{ otp: "" }}
          components={COMPONENTS}
          buttonText={t("auth.verify")}
          onSubmit={onOtpSubmit}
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
          <div className="mt-3 flex justify-end">
            <AppButton
              type="button"
              variant="ghost"
              size="sm"
              loading={resending}
              disabled={cooldown.active}
              onClick={onResend}
            >
              <FiRefreshCw className="size-3.5" />
              {cooldown.active
                ? t("auth.resendIn", { seconds: cooldown.remaining })
                : t("auth.resendOtp")}
            </AppButton>
          </div>
        </AppForm>
      )}

      {step === "reset" && (
        <AppForm
          key="fp-reset"
          schema={resetSchema}
          defaultValues={{ newPassword: "", confirmPassword: "" }}
          components={COMPONENTS}
          buttonText={t("auth.resetPassword")}
          onSubmit={onResetSubmit}
          layoutClassName="space-y-4"
          fields={[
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
      )}

      <div className="mt-5 text-center">
        <Link
          href="/signin"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <FiArrowLeft className="size-3.5 rtl:rotate-180" />
          {t("auth.backToLogin")}
        </Link>
      </div>
    </AuthLayout>
  );
}
