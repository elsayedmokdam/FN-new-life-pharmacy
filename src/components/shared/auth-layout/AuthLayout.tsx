"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { FiGlobe, FiPlusSquare } from "react-icons/fi";
import ThemeToggle from "@/components/theme/ThemeToggle";
import { useT } from "@/i18n/LocaleProvider";
import { setLocaleAction } from "@/services/actions/locale.action";

export default function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const { t, locale } = useT();
  const router = useRouter();
  const [, startTransition] = useTransition();

  const toggleLocale = () =>
    startTransition(async () => {
      await setLocaleAction(locale === "ar" ? "en" : "ar");
      router.refresh();
    });

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-10">
      <div className="absolute end-4 top-4 flex items-center gap-1">
        <button
          type="button"
          onClick={toggleLocale}
          aria-label={t("nav.language")}
          className="flex h-10 cursor-pointer items-center gap-1 rounded-xl px-3 text-sm font-semibold text-muted-foreground hover:bg-muted"
        >
          <FiGlobe className="size-4" />
          <span>{locale === "ar" ? "EN" : "عربي"}</span>
        </button>
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-linear-to-br from-main-color to-emerald-500 text-white shadow-lg">
            <FiPlusSquare className="size-7" />
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          {children}
        </div>

        <div className="rounded-xl border border-border bg-muted/50 px-4 py-2.5 text-center text-xs text-muted-foreground">
          {t("pos.cashOnlyNotice")}
        </div>
      </div>
    </div>
  );
}
