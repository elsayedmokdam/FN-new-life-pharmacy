"use client";

import { useEffect, useState } from "react";
import {
  FiClock,
  FiExternalLink,
  FiGlobe,
  FiHeadphones,
  FiMail,
  FiMessageCircle,
  FiPhone,
} from "react-icons/fi";
import { useT } from "@/i18n/LocaleProvider";
import {
  getPlatformContactAction,
  getPublicSignInContactAction,
} from "@/services/actions/settings.action";
import type { PublicPlatformContact } from "@/services/types/settings_interface";

let cachedAuthContact: { data: PublicPlatformContact | null; ts: number } | null = null;
const CACHE_TTL_MS = 120_000;

export function invalidatePlatformContactCache() {
  cachedAuthContact = null;
}

export function usePlatformContact({
  publicSignIn = false,
  initialData = null,
}: {
  publicSignIn?: boolean;
  initialData?: PublicPlatformContact | null;
} = {}) {
  const [fetched, setFetched] = useState<PublicPlatformContact | null>(() => {
    if (initialData) return initialData;
    if (
      !publicSignIn &&
      cachedAuthContact &&
      Date.now() - cachedAuthContact.ts < CACHE_TTL_MS
    ) {
      return cachedAuthContact.data;
    }
    return null;
  });
  const [loading, setLoading] = useState(() => !initialData && !fetched);

  useEffect(() => {
    if (initialData) return;
    if (
      !publicSignIn &&
      cachedAuthContact &&
      Date.now() - cachedAuthContact.ts < CACHE_TTL_MS
    ) {
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = publicSignIn
          ? await getPublicSignInContactAction()
          : await getPlatformContactAction();
        if (cancelled) return;
        if (res.ok && res.data?.data) {
          const raw = res.data.data as PublicPlatformContact & {
            publicPreview?: PublicPlatformContact;
          };
          const resolved = raw.publicPreview ?? raw;
          if (!publicSignIn) {
            cachedAuthContact = { data: resolved, ts: Date.now() };
          }
          setFetched(resolved);
        }
      } catch {
        // Non-blocking fallback when contact action is unavailable
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [initialData, publicSignIn]);

  const contact = initialData ?? fetched;
  return { contact, loading: !contact && loading };
}

export default function PlatformContactCard({
  contact: propContact,
  variant = "full",
  publicSignIn = false,
  contextNote,
  className = "",
}: {
  contact?: PublicPlatformContact | null;
  variant?: "full" | "compact" | "inline";
  publicSignIn?: boolean;
  contextNote?: string;
  className?: string;
}) {
  const { t, locale } = useT();
  const isAr = locale === "ar";
  const { contact, loading } = usePlatformContact({
    publicSignIn,
    initialData: propContact ?? null,
  });

  if (loading && !contact) return null;
  if (!contact || !contact.hasAnyChannel) {
    if (variant !== "full") return null;
    return (
      <div
        data-testid="platform-contact-empty"
        className={`rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground ${className}`}
      >
        <div className="flex items-center gap-2 font-semibold text-foreground">
          <FiHeadphones className="size-4 text-main-color" />
          <span>{t("platformContact.title")}</span>
        </div>
        <p className="mt-2 text-xs">{t("platformContact.notConfigured")}</p>
      </div>
    );
  }

  const displayName =
    (isAr ? contact.platformDisplayNameAr : contact.platformDisplayName) ||
    contact.platformDisplayName ||
    t("platformContact.title");
  const workingHours = isAr
    ? contact.workingHoursAr || contact.workingHours
    : contact.workingHours || contact.workingHoursAr;
  const availability = isAr
    ? contact.availabilityMessageAr || contact.availabilityMessage
    : contact.availabilityMessage || contact.availabilityMessageAr;
  const welcome = isAr
    ? contact.welcomeMessageAr || contact.welcomeMessage
    : contact.welcomeMessage || contact.welcomeMessageAr;

  const ch = contact.channels || {};
  const buildWaHref = (digits?: string | null, fallbackHref?: string | null) => {
    if (!digits) return fallbackHref || undefined;
    const baseMsg =
      contextNote ||
      (isAr
        ? ch.whatsapp?.defaultMessageAr || ch.whatsapp?.defaultMessage
        : ch.whatsapp?.defaultMessage || ch.whatsapp?.defaultMessageAr) ||
      "";
    return `https://wa.me/${digits}${baseMsg ? `?text=${encodeURIComponent(baseMsg)}` : ""}`;
  };

  const whatsappHref = ch.whatsapp
    ? buildWaHref(
        ch.whatsapp.digits,
        isAr ? ch.whatsapp.hrefAr || ch.whatsapp.href : ch.whatsapp.href,
      )
    : undefined;

  if (variant === "inline") {
    return (
      <div
        data-testid="platform-contact-inline"
        className={`flex flex-wrap items-center gap-2 text-xs ${className}`}
      >
        <span className="font-semibold text-muted-foreground">{displayName}:</span>
        {ch.whatsapp && whatsappHref && (
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
          >
            <FiMessageCircle className="size-3.5" />
            {t("platformContact.whatsapp")}
          </a>
        )}
        {ch.primaryPhone?.href && (
          <a
            href={ch.primaryPhone.href}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/40 px-2.5 py-1 font-semibold text-foreground hover:bg-muted"
            dir="ltr"
          >
            <FiPhone className="size-3.5 text-main-color" />
            {ch.primaryPhone.value}
          </a>
        )}
        {ch.supportEmail?.href && (
          <a
            href={ch.supportEmail.href}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/40 px-2.5 py-1 font-semibold text-foreground hover:bg-muted"
            dir="ltr"
          >
            <FiMail className="size-3.5 text-main-color" />
            {ch.supportEmail.value}
          </a>
        )}
      </div>
    );
  }

  if (variant === "compact") {
    return (
      <div
        data-testid="platform-contact-compact"
        className={`rounded-2xl border border-border bg-card p-4 shadow-xs ${className}`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-xl bg-main-color/15 text-main-color">
              <FiHeadphones className="size-4" />
            </span>
            <div>
              <h4 className="text-xs font-bold text-foreground">{displayName}</h4>
              {workingHours && (
                <p className="text-[11px] text-muted-foreground">{workingHours}</p>
              )}
            </div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          {ch.whatsapp && whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
            >
              <FiMessageCircle className="size-3.5" />
              {t("platformContact.whatsapp")}
            </a>
          )}
          {ch.primaryPhone?.href && (
            <a
              href={ch.primaryPhone.href}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 font-semibold text-foreground hover:bg-muted"
              dir="ltr"
            >
              <FiPhone className="size-3.5 text-main-color" />
              {ch.primaryPhone.value}
            </a>
          )}
          {ch.supportEmail?.href && (
            <a
              href={ch.supportEmail.href}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 font-semibold text-foreground hover:bg-muted"
              dir="ltr"
            >
              <FiMail className="size-3.5 text-main-color" />
              {ch.supportEmail.value}
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="platform-contact-full"
      className={`rounded-2xl border border-border bg-card p-5 shadow-sm space-y-4 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-main-color/15 text-main-color">
            <FiHeadphones className="size-5" />
          </span>
          <div>
            <h3 className="text-base font-bold text-foreground">{displayName}</h3>
            {welcome && (
              <p className="mt-0.5 text-xs text-muted-foreground">{welcome}</p>
            )}
          </div>
        </div>
        {workingHours && (
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground">
            <FiClock className="size-3.5 text-main-color" />
            <span>{workingHours}</span>
          </div>
        )}
      </div>

      {availability && (
        <div className="rounded-xl border border-main-color/25 bg-main-color/5 px-3.5 py-2 text-xs text-foreground">
          {availability}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ch.primaryPhone?.href && (
          <a
            href={ch.primaryPhone.href}
            className="flex items-center gap-3 rounded-xl border border-border bg-muted/20 p-3 transition hover:border-main-color/40 hover:bg-muted/40"
          >
            <FiPhone className="size-4 shrink-0 text-main-color" />
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-muted-foreground">
                {t("platformContact.primaryPhone")}
              </div>
              <div className="truncate text-sm font-bold text-foreground" dir="ltr">
                {ch.primaryPhone.value}
              </div>
            </div>
          </a>
        )}

        {ch.secondaryPhone?.href && (
          <a
            href={ch.secondaryPhone.href}
            className="flex items-center gap-3 rounded-xl border border-border bg-muted/20 p-3 transition hover:border-main-color/40 hover:bg-muted/40"
          >
            <FiPhone className="size-4 shrink-0 text-main-color" />
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-muted-foreground">
                {t("platformContact.secondaryPhone")}
              </div>
              <div className="truncate text-sm font-bold text-foreground" dir="ltr">
                {ch.secondaryPhone.value}
              </div>
            </div>
          </a>
        )}

        {ch.whatsapp && whatsappHref && (
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 transition hover:bg-emerald-500/15"
          >
            <FiMessageCircle className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                {t("platformContact.whatsapp")}
              </div>
              <div className="truncate text-sm font-bold text-foreground" dir="ltr">
                {ch.whatsapp.value}
              </div>
            </div>
          </a>
        )}

        {ch.supportEmail?.href && (
          <a
            href={ch.supportEmail.href}
            className="flex items-center gap-3 rounded-xl border border-border bg-muted/20 p-3 transition hover:border-main-color/40 hover:bg-muted/40"
          >
            <FiMail className="size-4 shrink-0 text-main-color" />
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-muted-foreground">
                {t("platformContact.supportEmail")}
              </div>
              <div className="truncate text-sm font-bold text-foreground" dir="ltr">
                {ch.supportEmail.value}
              </div>
            </div>
          </a>
        )}

        {ch.website?.href && (
          <a
            href={ch.website.href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-xl border border-border bg-muted/20 p-3 transition hover:border-main-color/40 hover:bg-muted/40"
          >
            <FiGlobe className="size-4 shrink-0 text-main-color" />
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-muted-foreground">
                {t("platformContact.website")}
              </div>
              <div className="truncate text-sm font-bold text-foreground" dir="ltr">
                {ch.website.value}
              </div>
            </div>
          </a>
        )}

        {ch.supportUrl?.href && (
          <a
            href={ch.supportUrl.href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-xl border border-border bg-muted/20 p-3 transition hover:border-main-color/40 hover:bg-muted/40"
          >
            <FiExternalLink className="size-4 shrink-0 text-main-color" />
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-muted-foreground">
                {t("platformContact.supportPortal")}
              </div>
              <div className="truncate text-sm font-bold text-foreground" dir="ltr">
                {ch.supportUrl.value}
              </div>
            </div>
          </a>
        )}
      </div>

      {(ch.sales || ch.technicalSupport) && (
        <div className="grid grid-cols-1 gap-3 border-t border-border pt-3 sm:grid-cols-2">
          {ch.sales && (
            <div className="rounded-xl border border-border bg-muted/20 p-3 text-xs space-y-1.5">
              <div className="font-bold text-foreground">
                {ch.sales.name || t("platformContact.salesDept")}
              </div>
              <div className="flex flex-wrap gap-2">
                {ch.sales.phoneHref && (
                  <a href={ch.sales.phoneHref} className="text-main-color hover:underline" dir="ltr">
                    {ch.sales.phone}
                  </a>
                )}
                {ch.sales.emailHref && (
                  <a href={ch.sales.emailHref} className="text-main-color hover:underline" dir="ltr">
                    {ch.sales.email}
                  </a>
                )}
                {ch.sales.whatsappHref && (
                  <a
                    href={buildWaHref(ch.sales.whatsappDigits, ch.sales.whatsappHref)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                  >
                    {t("platformContact.whatsapp")}
                  </a>
                )}
              </div>
            </div>
          )}

          {ch.technicalSupport && (
            <div className="rounded-xl border border-border bg-muted/20 p-3 text-xs space-y-1.5">
              <div className="font-bold text-foreground">
                {ch.technicalSupport.name || t("platformContact.techSupportDept")}
              </div>
              <div className="flex flex-wrap gap-2">
                {ch.technicalSupport.phoneHref && (
                  <a href={ch.technicalSupport.phoneHref} className="text-main-color hover:underline" dir="ltr">
                    {ch.technicalSupport.phone}
                  </a>
                )}
                {ch.technicalSupport.emailHref && (
                  <a href={ch.technicalSupport.emailHref} className="text-main-color hover:underline" dir="ltr">
                    {ch.technicalSupport.email}
                  </a>
                )}
                {ch.technicalSupport.whatsappHref && (
                  <a
                    href={buildWaHref(
                      ch.technicalSupport.whatsappDigits,
                      ch.technicalSupport.whatsappHref,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                  >
                    {t("platformContact.whatsapp")}
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
