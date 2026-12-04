"use client";

import { FiExternalLink } from "react-icons/fi";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import Money from "@/components/shared/money/Money";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import IsEmpty from "@/components/shared/is-empty/IsEmpty";
import { useT } from "@/i18n/LocaleProvider";
import { formatDate, formatDateTime } from "@/lib/format";
import type {
  MySubscriptionPayload,
  SubscriptionCashCollection,
} from "@/services/types/subscription_interface";

function QuotaBar({
  label,
  used,
  max,
}: {
  label: string;
  used: number;
  max: number;
}) {
  const pct = max > 0 ? Math.min(100, Math.round((used / max) * 100)) : 0;
  return (
    <div className="space-y-1.5 rounded-xl border border-border bg-muted/30 p-3.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-foreground">{label}</span>
        <span className="num font-bold">
          {used} / {max}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full rounded-full ${pct >= 90 ? "bg-destructive" : "bg-main-color"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default function MySubscriptionView({
  data,
}: {
  data: MySubscriptionPayload;
}) {
  const { t, locale } = useT();
  const sub = data.subscription;

  const columns: Column<SubscriptionCashCollection>[] = [
    {
      key: "receipt",
      header: t("subscription.receiptNumber"),
      cell: (c) => (
        <span className="font-mono font-semibold">{c.receiptNumber}</span>
      ),
    },
    {
      key: "amount",
      header: t("owners.cashAmount"),
      cell: (c) => (
        <Money minor={c.amountMinor} currency={c.currency} tone="deposit" />
      ),
    },
    {
      key: "collectedAt",
      header: t("subscription.collectedAt"),
      cell: (c) => formatDateTime(c.collectedAt, locale),
    },
    {
      key: "recordedBy",
      header: t("subscription.recordedBy"),
      cell: (c) => c.recordedBy?.fullName || "—",
    },
    {
      key: "voucher",
      header: t("app.actions"),
      align: "end",
      cell: (c) =>
        c.voucherFileId ? (
          <a
            href={`/api/files/${c.voucherFileId}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-main-color hover:underline"
          >
            <FiExternalLink className="size-3.5" />
            {t("subscription.viewVoucher")}
          </a>
        ) : (
          "—"
        ),
    },
  ];

  return (
    <div className="space-y-6 p-4 lg:p-6">
      {!sub ? (
        <IsEmpty message={t("subscription.noSub")} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold">
                  {sub.planSnapshot?.name || "—"}
                </h2>
                <StatusBadge value={sub.effectiveStatus} />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("subscription.expiresAt")}:{" "}
                <strong>{formatDate(sub.expiresAt, locale)}</strong>
              </p>
            </div>
            <Money
              minor={sub.planSnapshot?.priceMinor ?? 0}
              currency={sub.planSnapshot?.currency}
              className="text-xl"
            />
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h3 className="mb-4 text-sm font-bold">{t("subscription.usage")}</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <QuotaBar
                label={t("subscription.maxBranches")}
                used={data.usage.branchesUsed}
                max={data.usage.maxBranches}
              />
              <QuotaBar
                label={t("subscription.maxStaff")}
                used={data.usage.staffUsed}
                max={data.usage.maxStaff}
              />
              <QuotaBar
                label={t("subscription.ocrQuota")}
                used={data.usage.ocrUsedThisMonth}
                max={data.usage.monthlyOcrQuota}
              />
              <QuotaBar
                label={t("subscription.whatsappQuota")}
                used={data.usage.whatsappUsedThisMonth}
                max={data.usage.monthlyWhatsappQuota}
              />
            </div>
          </div>
        </>
      )}

      <div className="space-y-2">
        <h3 className="text-sm font-bold">
          {t("subscription.cashCollections")}
        </h3>
        <DataTable
          columns={columns}
          rows={data.cashCollections}
          rowKey={(r) => r._id}
        />
      </div>
    </div>
  );
}
