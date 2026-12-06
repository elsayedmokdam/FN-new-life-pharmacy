"use client";

import Link from "next/link";
import { FiLock, FiArrowUpRight } from "react-icons/fi";
import PlatformContactCard from "@/components/shared/platform-contact/PlatformContactCard";
import { useT } from "@/i18n/LocaleProvider";
import type { FeatureAccessDecision } from "@/hooks/useSubscriptionFeature";

export default function FeatureUpgradeNotice({
  title,
  reason = "not_in_plan",
  isOwner = true,
  compact = false,
}: {
  title?: string;
  reason?: FeatureAccessDecision["reason"];
  isOwner?: boolean;
  compact?: boolean;
}) {
  const { t } = useT();

  const description =
    reason === "suspended"
      ? t("subscription.featureSuspendedDesc")
      : reason === "expired_read_only"
        ? t("subscription.featureExpiredWriteDesc")
        : t("subscription.featureUnavailableDesc");

  return (
    <div
      data-testid="feature-upgrade-notice"
      className={`rounded-2xl border border-amber-500/30 bg-amber-500/5 ${compact ? "p-3" : "p-5"} shadow-xs`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <FiLock className="size-4" />
          </span>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-foreground">
              {title || t("subscription.featureUnavailableTitle")}
            </h3>
            <p className="text-xs text-muted-foreground">{description}</p>
          </div>
        </div>
        {isOwner && (
          <Link
            href="/owner/subscription"
            className="inline-flex items-center gap-1 rounded-xl border border-amber-500/40 bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
          >
            {t("nav.mySubscription")}
            <FiArrowUpRight className="size-3.5" />
          </Link>
        )}
      </div>
      {isOwner && !compact && (
        <div className="mt-3 border-t border-amber-500/20 pt-3">
          <PlatformContactCard variant="inline" />
        </div>
      )}
    </div>
  );
}
