"use client";

import { useMemo, useState } from "react";
import {
  FiAlertTriangle,
  FiArrowUpCircle,
  FiCheck,
  FiClock,
  FiExternalLink,
  FiX,
  FiXCircle,
} from "react-icons/fi";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import Money from "@/components/shared/money/Money";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import IsEmpty from "@/components/shared/is-empty/IsEmpty";
import AppButton from "@/components/shared/app-button/AppButton";
import PlatformContactCard from "@/components/shared/platform-contact/PlatformContactCard";
import AskToUpgradeModal from "./AskToUpgradeModal";
import { useT } from "@/i18n/LocaleProvider";
import { formatDate, formatDateTime } from "@/lib/format";
import { cancelMyUpgradeRequestAction } from "@/services/actions/upgradeRequest.action";
import { confirmDialog, notify } from "@/services/utils/helpers/alerts";
import { safeAction } from "@/services/utils/safeAction";
import type {
  MySubscriptionPayload,
  SubscriptionCashCollection,
  SubscriptionPlan,
} from "@/services/types/subscription_interface";
import type { SubscriptionUpgradeRequest } from "@/services/types/upgradeRequest_interface";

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
  availablePlans = [],
  initialUpgradeRequests = [],
  initialActiveRequest = null,
}: {
  data: MySubscriptionPayload;
  availablePlans?: SubscriptionPlan[];
  initialUpgradeRequests?: SubscriptionUpgradeRequest[];
  initialActiveRequest?: SubscriptionUpgradeRequest | null;
}) {
  const { t, locale } = useT();
  const sub = data.subscription;
  const [requests, setRequests] = useState<SubscriptionUpgradeRequest[]>(
    initialUpgradeRequests,
  );
  const [activeRequest, setActiveRequest] =
    useState<SubscriptionUpgradeRequest | null>(initialActiveRequest);
  const [upgradeTargetPlan, setUpgradeTargetPlan] =
    useState<SubscriptionPlan | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [nowMs] = useState(() => Date.now());

  const expiresAt = sub?.expiresAt;
  const remainingDays = useMemo(() => {
    if (!expiresAt) return null;
    return Math.ceil((new Date(expiresAt).getTime() - nowMs) / 86_400_000);
  }, [expiresAt, nowMs]);

  const statusTone = useMemo(() => {
    if (!sub) return null;
    if (sub.effectiveStatus === "suspended") return "danger";
    if (sub.effectiveStatus === "expired") return "danger";
    if (sub.effectiveStatus === "grace_period") return "warning";
    if (remainingDays !== null && remainingDays <= 10) return "warning";
    return "ok";
  }, [sub, remainingDays]);

  const handleCancelRequest = async (reqDoc: SubscriptionUpgradeRequest) => {
    const ok = await confirmDialog({
      title: t("app.confirm"),
      text: t("upgradeRequest.cancelBtn"),
      confirmText: t("app.confirm"),
      cancelText: t("app.cancel"),
      danger: true,
    });
    if (!ok) return;
    setCancellingId(reqDoc._id);
    try {
      const res = await safeAction(() =>
        cancelMyUpgradeRequestAction(reqDoc._id),
      );
      if (!res.ok) return notify.apiError(res.error);
      const updated = res.data.data;
      setRequests((prev) =>
        prev.map((r) => (r._id === updated._id ? updated : r)),
      );
      if (activeRequest?._id === updated._id) {
        setActiveRequest(null);
      }
      notify.success(t("upgradeRequest.cancelledSuccess"));
    } finally {
      setCancellingId(null);
    }
  };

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

  const requestColumns: Column<SubscriptionUpgradeRequest>[] = [
    {
      key: "ref",
      header: t("upgradeRequest.referenceNumber"),
      cell: (r) => (
        <span className="font-mono text-xs font-bold">{r.referenceNumber}</span>
      ),
    },
    {
      key: "plan",
      header: t("upgradeRequest.targetPlan"),
      cell: (r) => (
        <div>
          <div className="font-semibold">{r.requestedPlanSnapshot.name}</div>
          <Money
            minor={r.requestedPlanSnapshot.priceMinor}
            currency={r.requestedPlanSnapshot.currency}
            className="text-xs"
          />
        </div>
      ),
    },
    {
      key: "status",
      header: t("app.status"),
      cell: (r) => (
        <div className="space-y-1">
          <StatusBadge value={r.status} />
          {r.ownerVisibleNote && (
            <div className="max-w-xs text-[11px] text-muted-foreground">
              {r.ownerVisibleNote}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "date",
      header: t("app.date"),
      cell: (r) => formatDateTime(r.createdAt, locale),
    },
    {
      key: "actions",
      header: t("app.actions"),
      align: "end",
      cell: (r) =>
        ["pending", "contacted", "negotiating"].includes(r.status) ? (
          <AppButton
            size="sm"
            variant="outline"
            loading={cancellingId === r._id}
            onClick={() => handleCancelRequest(r)}
          >
            <FiXCircle className="size-3.5" />
            {t("upgradeRequest.cancelBtn")}
          </AppButton>
        ) : (
          "—"
        ),
    },
  ];

  const currentPlanCode = sub?.planSnapshot?.code;

  return (
    <div className="space-y-4 p-3 lg:p-4">
      {/* Status Alert Strip (Grace / Expiring Soon / Expired / Suspended) */}
      {sub && statusTone && statusTone !== "ok" && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-sm ${
            statusTone === "danger"
              ? "border-destructive/40 bg-destructive/10 text-foreground"
              : "border-amber-500/40 bg-amber-500/10 text-foreground"
          }`}
        >
          <div className="flex items-start gap-2.5">
            <FiAlertTriangle
              className={`mt-0.5 size-5 shrink-0 ${
                statusTone === "danger" ? "text-destructive" : "text-amber-600"
              }`}
            />
            <div>
              <div className="font-bold">
                {sub.effectiveStatus === "suspended"
                  ? t("subscription.statusBannerSuspended")
                  : sub.effectiveStatus === "expired"
                    ? t("subscription.statusBannerExpired")
                    : sub.effectiveStatus === "grace_period"
                      ? t("subscription.statusBannerGrace")
                      : t("subscription.statusBannerExpiring", {
                          days: Math.max(0, remainingDays ?? 0),
                        })}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t("subscription.statusBannerActionHint")}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Active Upgrade Request Banner */}
      {activeRequest && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-main-color/35 bg-main-color/5 p-4 text-xs">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-bold text-foreground">
              <FiClock className="size-4 text-main-color" />
              <span>
                {t("upgradeRequest.activeBannerTitle")} (
                <span className="font-mono">{activeRequest.referenceNumber}</span>)
              </span>
              <StatusBadge value={activeRequest.status} />
            </div>
            <p className="text-muted-foreground">
              {t("upgradeRequest.activeBannerDesc", {
                plan: activeRequest.requestedPlanSnapshot.name,
              })}
            </p>
          </div>
          <AppButton
            size="sm"
            variant="outline"
            loading={cancellingId === activeRequest._id}
            onClick={() => handleCancelRequest(activeRequest)}
          >
            <FiXCircle className="size-3.5" />
            {t("upgradeRequest.cancelBtn")}
          </AppButton>
        </div>
      )}

      {!sub ? (
        <IsEmpty message={t("subscription.noSub")} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold">
                  {sub.planSnapshot?.name || "—"}
                </h2>
                <StatusBadge value={sub.effectiveStatus} />
                {remainingDays !== null && remainingDays > 0 && (
                  <span className="rounded-full border border-border bg-muted/40 px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                    {t("subscription.remainingDaysBadge", {
                      days: remainingDays,
                    })}
                  </span>
                )}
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

          <div className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div>
              <h3 className="mb-4 text-sm font-bold">{t("subscription.usage")}</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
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
                  label={t("subscription.prescriptionAiQuota")}
                  used={data.usage.prescriptionAiUsedThisMonth ?? 0}
                  max={data.usage.monthlyPrescriptionAiQuota ?? 150}
                />
                <QuotaBar
                  label={t("subscription.whatsappQuota")}
                  used={data.usage.whatsappUsedThisMonth}
                  max={data.usage.monthlyWhatsappQuota}
                />
              </div>
            </div>

            <div>
              <h3 className="mb-2.5 text-sm font-bold">
                {t("subscription.includedFeatures")}
              </h3>
              <div className="flex flex-wrap gap-2 text-xs">
                {[
                  {
                    key: "ocr",
                    label: t("subscription.featureOcr"),
                    enabled: Boolean(sub.planSnapshot?.features?.ocr ?? true),
                  },
                  {
                    key: "whatsapp",
                    label: t("subscription.featureWhatsapp"),
                    enabled: Boolean(
                      sub.planSnapshot?.features?.whatsapp ?? true,
                    ),
                  },
                  {
                    key: "multiBranchAnalytics",
                    label: t("subscription.featureMultiBranch"),
                    enabled: Boolean(
                      sub.planSnapshot?.features?.multiBranchAnalytics ?? true,
                    ),
                  },
                  {
                    key: "inventoryForecasting",
                    label: t("subscription.featureForecasting"),
                    enabled:
                      sub.planSnapshot?.features?.inventoryForecasting !== false,
                  },
                  {
                    key: "aiPrescriptionScanner",
                    label: t("subscription.featureAiPrescription"),
                    enabled:
                      sub.planSnapshot?.features?.aiPrescriptionScanner === true,
                  },
                  {
                    key: "medicineProfitabilityAnalytics",
                    label: t("subscription.featureProfitability"),
                    enabled:
                      sub.planSnapshot?.features
                        ?.medicineProfitabilityAnalytics === true,
                  },
                ].map((feat) => (
                  <span
                    key={feat.key}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium ${
                      feat.enabled
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "border-border bg-muted/50 text-muted-foreground line-through"
                    }`}
                  >
                    {feat.enabled ? "✓" : "✕"} {feat.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Available Plans & Comparison */}
      {availablePlans.length > 0 && (
        <div className="space-y-4">
          <div>
            <h3 className="text-base font-bold text-foreground">
              {t("upgradeRequest.availablePlansTitle")}
            </h3>
            <p className="text-xs text-muted-foreground">
              {t("upgradeRequest.availablePlansSubtitle")}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {availablePlans.map((plan) => {
              const isCurrent = Boolean(
                currentPlanCode && plan.code === currentPlanCode,
              );
              const featureRows = [
                {
                  label: t("subscription.featureOcr"),
                  on: plan.features?.ocr ?? true,
                },
                {
                  label: t("subscription.featureWhatsapp"),
                  on: plan.features?.whatsapp ?? true,
                },
                {
                  label: t("subscription.featureMultiBranch"),
                  on: plan.features?.multiBranchAnalytics ?? true,
                },
                {
                  label: t("subscription.featureForecasting"),
                  on: plan.features?.inventoryForecasting !== false,
                },
                {
                  label: t("subscription.featureAiPrescription"),
                  on: plan.features?.aiPrescriptionScanner === true,
                },
                {
                  label: t("subscription.featureProfitability"),
                  on: plan.features?.medicineProfitabilityAnalytics === true,
                },
              ];

              return (
                <div
                  key={plan._id}
                  className={`flex flex-col justify-between gap-4 rounded-2xl border p-5 shadow-xs ${
                    isCurrent
                      ? "border-main-color bg-main-color/5"
                      : "border-border bg-card"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-base font-bold text-foreground">
                          {plan.name}
                        </h4>
                        {plan.description && (
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {plan.description}
                          </p>
                        )}
                      </div>
                      {isCurrent && (
                        <span className="rounded-full bg-main-color/15 px-2.5 py-0.5 text-[11px] font-bold text-main-color">
                          {t("upgradeRequest.currentPlanBadge")}
                        </span>
                      )}
                    </div>

                    <div className="text-2xl font-extrabold">
                      <Money minor={plan.priceMinor} currency={plan.currency} />
                      <span className="ms-1 text-xs font-normal text-muted-foreground">
                        / {plan.durationDays} {t("upgradeRequest.days")}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-muted/20 p-3 text-xs">
                      <div>
                        {t("subscription.maxBranches")}:{" "}
                        <strong>{plan.maxBranches}</strong>
                      </div>
                      <div>
                        {t("subscription.maxStaff")}:{" "}
                        <strong>{plan.maxStaff}</strong>
                      </div>
                      <div>
                        {t("subscription.ocrQuota")}:{" "}
                        <strong>{plan.monthlyOcrQuota}</strong>
                      </div>
                      <div>
                        {t("subscription.prescriptionAiQuota")}:{" "}
                        <strong>{plan.monthlyPrescriptionAiQuota ?? 150}</strong>
                      </div>
                    </div>

                    <ul className="space-y-1.5 text-xs">
                      {featureRows.map((fr) => (
                        <li
                          key={fr.label}
                          className={`flex items-center gap-2 ${
                            fr.on
                              ? "text-foreground"
                              : "text-muted-foreground line-through"
                          }`}
                        >
                          {fr.on ? (
                            <FiCheck className="size-3.5 shrink-0 text-emerald-600" />
                          ) : (
                            <FiX className="size-3.5 shrink-0 text-muted-foreground" />
                          )}
                          <span>{fr.label}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <AppButton
                    type="button"
                    variant={isCurrent ? "outline" : "default"}
                    disabled={Boolean(activeRequest)}
                    onClick={() => setUpgradeTargetPlan(plan)}
                  >
                    <FiArrowUpCircle className="size-4" />
                    {isCurrent
                      ? t("upgradeRequest.requestRenewalBtn")
                      : t("upgradeRequest.askToUpgradeBtn")}
                  </AppButton>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Upgrade Request History */}
      {requests.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-base font-bold">
            {t("upgradeRequest.myRequestsTitle")}
          </h3>
          <DataTable
            columns={requestColumns}
            rows={requests}
            rowKey={(r) => r._id}
          />
        </div>
      )}

      {/* Cash Payment History */}
      <div className="space-y-3">
        <h3 className="text-base font-bold">{t("subscription.cashHistory")}</h3>
        <DataTable
          columns={columns}
          rows={data.cashCollections}
          rowKey={(c) => c._id}
        />
      </div>

      {/* Platform Administration Contact Card */}
      <PlatformContactCard variant="full" />

      <AskToUpgradeModal
        open={Boolean(upgradeTargetPlan)}
        onClose={() => setUpgradeTargetPlan(null)}
        selectedPlan={upgradeTargetPlan}
        currentPlanName={sub?.planSnapshot?.name ?? null}
        onSubmitted={(reqDoc) => {
          setRequests((prev) => [reqDoc, ...prev]);
          setActiveRequest(reqDoc);
        }}
      />
    </div>
  );
}
