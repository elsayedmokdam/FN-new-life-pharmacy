"use client";

import { useMemo, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import {
  FiCreditCard,
  FiEdit2,
  FiExternalLink,
  FiPlus,
  FiRefreshCw,
} from "react-icons/fi";
import SegmentedTabs from "@/components/shared/segmented-tabs/SegmentedTabs";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import Money from "@/components/shared/money/Money";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import ReasonDialog from "@/components/shared/modal/ReasonDialog";
import AppForm from "@/components/shared/app-form/AppForm";
import AppInput from "@/components/shared/app-input/AppInput";
import AppMoneyInput from "@/components/shared/app-money-input/AppMoneyInput";
import AppSelectOptions from "@/components/shared/app-select-options/AppSelectOptions";
import AppCheckbox from "@/components/shared/app-checkbox/AppCheckbox";
import UpgradeRequestsTab from "./UpgradeRequestsTab";
import { useT } from "@/i18n/LocaleProvider";
import { formatDate, formatDateTime } from "@/lib/format";
import { formatMinor, minorToInput, parseMinor } from "@/lib/money";
import $SCHEMAS_REPOSITORY from "@/schemas/schemas.repo";
import {
  createPlanAction,
  createSubscriptionAction,
  getCashCollectionsAction,
  getPlansAction,
  getSubscriptionsAction,
  renewSubscriptionAction,
  setSubscriptionStatusAction,
  syncPlanSubscribersAction,
  updatePlanAction,
} from "@/services/actions/subscriptions.action";
import { notify } from "@/services/utils/helpers/alerts";
import type { Paginated } from "@/services/types/api_interface";
import type { OwnerRow } from "@/services/types/owner_interface";
import type {
  CashCollectionsPage,
  SubscriptionCashCollection,
  SubscriptionPlan,
  SubscriptionRecord,
} from "@/services/types/subscription_interface";

const COMPONENTS = {
  input: AppInput,
  money: AppMoneyInput,
  select: AppSelectOptions,
  checkbox: AppCheckbox,
};

export default function SubscriptionsView({
  initialPlans,
  initialSubs,
  initialCash,
  owners,
}: {
  initialPlans: SubscriptionPlan[];
  initialSubs: Paginated<SubscriptionRecord>;
  initialCash: CashCollectionsPage;
  owners: OwnerRow[];
}) {
  const { t, locale } = useT();
  const searchParams = useSearchParams();
  const initialTab =
    searchParams.get("tab") === "requests"
      ? "requests"
      : searchParams.get("tab") === "plans"
        ? "plans"
        : searchParams.get("tab") === "cash"
          ? "cash"
          : "subs";
  const [tab, setTab] = useState<"subs" | "plans" | "cash" | "requests">(
    initialTab,
  );
  const [plans, setPlans] = useState(initialPlans);
  const [subs, setSubs] = useState(initialSubs);
  const [cash, setCash] = useState(initialCash);
  const [pending, startTransition] = useTransition();

  const [planModal, setPlanModal] = useState<"create" | SubscriptionPlan | null>(
    null,
  );
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignVoucher, setAssignVoucher] = useState<File | null>(null);
  const [renewTarget, setRenewTarget] = useState<SubscriptionRecord | null>(
    null,
  );
  const [renewVoucher, setRenewVoucher] = useState<File | null>(null);
  const [statusTarget, setStatusTarget] = useState<SubscriptionRecord | null>(
    null,
  );
  const [syncPlanTarget, setSyncPlanTarget] = useState<SubscriptionPlan | null>(
    null,
  );

  const createPlanSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Admin.planSchema(t, "create"),
    [t],
  );
  const editPlanSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Admin.planSchema(t, "edit"),
    [t],
  );
  const assignSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Admin.assignSubscriptionSchema(t),
    [t],
  );
  const renewSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Admin.renewSubscriptionSchema(t),
    [t],
  );

  const reloadAll = () => {
    startTransition(async () => {
      const [pRes, sRes, cRes] = await Promise.all([
        getPlansAction(),
        getSubscriptionsAction({ page: subs.meta.page, limit: 25 }),
        getCashCollectionsAction({ page: cash.meta.page, limit: 25 }),
      ]);
      if (pRes.ok) setPlans(pRes.data.data);
      if (sRes.ok) setSubs(sRes.data.data);
      if (cRes.ok) setCash(cRes.data.data);
    });
  };

  const onSubmitPlan = async (values: any) => {
    const priceMinor = parseMinor(values.priceMajor) ?? 0;
    const features = {
      ocr: Boolean(values.featureOcr),
      whatsapp: Boolean(values.featureWhatsapp),
      multiBranchAnalytics: Boolean(values.featureMultiBranch),
      inventoryForecasting: Boolean(values.featureInventoryForecasting),
      aiPrescriptionScanner: Boolean(values.featureAiPrescriptionScanner),
      medicineProfitabilityAnalytics: Boolean(
        values.featureMedicineProfitabilityAnalytics,
      ),
    };
    if (planModal === "create") {
      const res = await createPlanAction({
        name: values.name.trim(),
        code: values.code.trim().toUpperCase(),
        description: values.description?.trim() || undefined,
        priceMinor,
        durationDays: Number(values.durationDays),
        maxBranches: Number(values.maxBranches),
        maxStaff: Number(values.maxStaff),
        monthlyOcrQuota: Number(values.monthlyOcrQuota),
        monthlyPrescriptionAiQuota: Number(values.monthlyPrescriptionAiQuota),
        monthlyWhatsappQuota: Number(values.monthlyWhatsappQuota),
        features,
      });
      if (!res.ok) return notify.apiError(res.error);
      notify.success(t("app.createdSuccess"));
    } else if (planModal) {
      const res = await updatePlanAction(planModal._id, {
        name: values.name.trim(),
        description: values.description?.trim() || undefined,
        priceMinor,
        durationDays: Number(values.durationDays),
        maxBranches: Number(values.maxBranches),
        maxStaff: Number(values.maxStaff),
        monthlyOcrQuota: Number(values.monthlyOcrQuota),
        monthlyPrescriptionAiQuota: Number(values.monthlyPrescriptionAiQuota),
        monthlyWhatsappQuota: Number(values.monthlyWhatsappQuota),
        features,
        status: values.status,
      });
      if (!res.ok) return notify.apiError(res.error);
      notify.success(t("app.updatedSuccess"));
    }
    setPlanModal(null);
    reloadAll();
  };

  const onSyncPlanSubscribers = async (reason: string) => {
    if (!syncPlanTarget) return;
    const res = await syncPlanSubscribersAction(syncPlanTarget._id, {
      confirm: true,
      reason: reason || undefined,
    });
    if (!res.ok) return notify.apiError(res.error);
    notify.success(
      `${t("subscription.syncSubscribersSuccess")} (${res.data.data.affectedSubscriptionsCount})`,
    );
    setSyncPlanTarget(null);
    reloadAll();
  };

  const onAssignSub = async (values: any) => {
    const amountMinor = parseMinor(values.amountMajor) ?? 0;
    let payload: any;
    if (assignVoucher) {
      const fd = new FormData();
      fd.append("ownerId", values.ownerId);
      fd.append("planId", values.planId);
      fd.append("amountMinor", String(amountMinor));
      fd.append("paymentMethod", "cash");
      if (values.referenceNote?.trim())
        fd.append("referenceNote", values.referenceNote.trim());
      fd.append("voucher", assignVoucher);
      payload = fd;
    } else {
      payload = {
        ownerId: values.ownerId,
        planId: values.planId,
        amountMinor,
        paymentMethod: "cash" as const,
        referenceNote: values.referenceNote?.trim() || undefined,
      };
    }
    const res = await createSubscriptionAction(payload);
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("app.createdSuccess"));
    setAssignOpen(false);
    setAssignVoucher(null);
    reloadAll();
  };

  const onRenewSub = async (values: any) => {
    if (!renewTarget) return;
    const amountMinor = parseMinor(values.amountMajor) ?? 0;
    let payload: any;
    if (renewVoucher) {
      const fd = new FormData();
      if (values.planId) fd.append("planId", values.planId);
      if (values.durationDays) fd.append("durationDays", values.durationDays);
      fd.append("amountMinor", String(amountMinor));
      fd.append("paymentMethod", "cash");
      if (values.referenceNote?.trim())
        fd.append("referenceNote", values.referenceNote.trim());
      fd.append("voucher", renewVoucher);
      payload = fd;
    } else {
      payload = {
        planId: values.planId || undefined,
        durationDays: values.durationDays
          ? Number(values.durationDays)
          : undefined,
        amountMinor,
        paymentMethod: "cash" as const,
        referenceNote: values.referenceNote?.trim() || undefined,
      };
    }
    const res = await renewSubscriptionAction(renewTarget._id, payload);
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("app.updatedSuccess"));
    setRenewTarget(null);
    setRenewVoucher(null);
    reloadAll();
  };

  const onToggleSubStatus = async (reason: string) => {
    if (!statusTarget) return;
    const next =
      statusTarget.effectiveStatus === "suspended" ? "active" : "suspended";
    const res = await setSubscriptionStatusAction(statusTarget._id, {
      status: next,
      reason: reason || undefined,
    });
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("app.updatedSuccess"));
    setStatusTarget(null);
    reloadAll();
  };

  const ownerOptions = [
    { label: t("subscription.selectOwner"), value: "" },
    ...owners.map((o) => ({ label: `${o.fullName} (${o.email})`, value: o._id })),
  ];
  const planOptions = [
    { label: t("owners.selectPlan"), value: "" },
    ...plans
      .filter((p) => p.status === "active")
      .map((p) => ({
        label: `${p.name} (${formatMinor(p.priceMinor)} ${p.currency})`,
        value: p._id,
      })),
  ];

  const subColumns: Column<SubscriptionRecord>[] = [
    {
      key: "owner",
      header: t("roles.owner"),
      cell: (s) => (
        <span className="font-semibold">
          {typeof s.ownerId === "object" && s.ownerId ? s.ownerId.fullName : "—"}
        </span>
      ),
    },
    {
      key: "plan",
      header: t("subscription.planName"),
      cell: (s) => s.planSnapshot?.name || "—",
    },
    {
      key: "expiresAt",
      header: t("subscription.expiresAt"),
      cell: (s) => formatDate(s.expiresAt, locale),
    },
    {
      key: "status",
      header: t("app.status"),
      cell: (s) => <StatusBadge value={s.effectiveStatus} />,
    },
    {
      key: "actions",
      header: t("app.actions"),
      align: "end",
      cell: (s) => (
        <div className="flex justify-end gap-1.5">
          <AppButton size="sm" onClick={() => setRenewTarget(s)}>
            <FiRefreshCw className="size-3.5" />
            {t("subscription.renewCash")}
          </AppButton>
          <AppButton
            size="sm"
            variant="outline"
            onClick={() => setStatusTarget(s)}
          >
            {s.effectiveStatus === "suspended"
              ? t("status.active")
              : t("status.suspended")}
          </AppButton>
        </div>
      ),
    },
  ];

  const cashColumns: Column<SubscriptionCashCollection>[] = [
    {
      key: "receipt",
      header: t("subscription.receiptNumber"),
      cell: (c) => <span className="font-mono font-semibold">{c.receiptNumber}</span>,
    },
    {
      key: "owner",
      header: t("roles.owner"),
      cell: (c) => c.ownerId?.fullName || "—",
    },
    {
      key: "amount",
      header: t("owners.cashAmount"),
      cell: (c) => <Money minor={c.amountMinor} currency={c.currency} tone="deposit" />,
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
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-3.5 p-3 lg:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs
          value={tab}
          onChange={setTab}
          options={[
            { value: "subs", label: t("subscription.ownerSubs") },
            { value: "plans", label: t("subscription.plans") },
            { value: "cash", label: t("subscription.cashCollections") },
            { value: "requests", label: t("upgradeRequest.adminTab") },
          ]}
        />
        <div className="flex flex-wrap gap-2">
          <AppButton variant="outline" onClick={() => setPlanModal("create")}>
            <FiPlus className="size-4" />
            {t("subscription.newPlan")}
          </AppButton>
          <AppButton onClick={() => setAssignOpen(true)}>
            <FiCreditCard className="size-4" />
            {t("subscription.recordCash")}
          </AppButton>
        </div>
      </div>

      {tab === "subs" && (
        <div className="space-y-4">
          <DataTable
            columns={subColumns}
            rows={subs.data}
            rowKey={(r) => r._id}
            loading={pending}
            storageKey="admin-subs"
          />
          <TablePagination
            meta={subs.meta}
            onPage={(p) =>
              startTransition(async () => {
                const res = await getSubscriptionsAction({ page: p, limit: 25 });
                if (res.ok) setSubs(res.data.data);
              })
            }
          />
        </div>
      )}

      {tab === "plans" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {plans.map((p) => (
            <div
              key={p._id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold">{p.name}</h3>
                    <span className="font-mono text-xs text-muted-foreground">
                      {p.code}
                    </span>
                  </div>
                  <StatusBadge value={p.status} />
                </div>
                <div className="text-2xl font-extrabold">
                  <Money minor={p.priceMinor} currency={p.currency} />
                  <span className="ms-1 text-xs font-normal text-muted-foreground">
                    / {p.durationDays}d
                  </span>
                </div>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <div>
                    {t("subscription.maxBranches")}:{" "}
                    <strong className="text-foreground">{p.maxBranches}</strong>
                  </div>
                  <div>
                    {t("subscription.maxStaff")}:{" "}
                    <strong className="text-foreground">{p.maxStaff}</strong>
                  </div>
                  <div>
                    {t("subscription.ocrQuota")}:{" "}
                    <strong className="text-foreground">
                      {p.monthlyOcrQuota}
                    </strong>
                  </div>
                  <div>
                    {t("subscription.prescriptionAiQuota")}:{" "}
                    <strong className="text-foreground">
                      {p.monthlyPrescriptionAiQuota ?? 150}
                    </strong>
                  </div>
                  <div>
                    {t("subscription.whatsappQuota")}:{" "}
                    <strong className="text-foreground">
                      {p.monthlyWhatsappQuota}
                    </strong>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
                  {[
                    {
                      label: t("subscription.featureForecasting"),
                      on: p.features?.inventoryForecasting !== false,
                    },
                    {
                      label: t("subscription.featureAiPrescription"),
                      on: p.features?.aiPrescriptionScanner === true,
                    },
                    {
                      label: t("subscription.featureProfitability"),
                      on: p.features?.medicineProfitabilityAnalytics === true,
                    },
                  ].map((badge) => (
                    <span
                      key={badge.label}
                      className={`rounded-full border px-2 py-0.5 font-medium ${
                        badge.on
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : "border-border bg-muted/50 text-muted-foreground"
                      }`}
                    >
                      {badge.on ? "✓ " : "✕ "}
                      {badge.label}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <AppButton
                  size="sm"
                  variant="outline"
                  onClick={() => setPlanModal(p)}
                >
                  <FiEdit2 className="size-3.5" />
                  {t("subscription.editPlan")}
                </AppButton>
                <AppButton
                  size="sm"
                  variant="outline"
                  onClick={() => setSyncPlanTarget(p)}
                >
                  <FiRefreshCw className="size-3.5" />
                  {t("subscription.syncSubscribers")}
                </AppButton>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "cash" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl border border-border bg-card px-5 py-3 shadow-sm">
            <span className="text-sm font-bold">
              {t("subscription.cashCollections")}
            </span>
            <Money minor={cash.totalCollectedMinor} tone="deposit" className="text-lg" />
          </div>
          <DataTable
            columns={cashColumns}
            rows={cash.data}
            rowKey={(r) => r._id}
            loading={pending}
            storageKey="admin-cash"
          />
          <TablePagination
            meta={cash.meta}
            onPage={(p) =>
              startTransition(async () => {
                const res = await getCashCollectionsAction({ page: p, limit: 25 });
                if (res.ok) setCash(res.data.data);
              })
            }
          />
        </div>
      )}

      {tab === "requests" && (
        <UpgradeRequestsTab
          onFulfilled={() => {
            startTransition(async () => {
              const [sRes, cRes] = await Promise.all([
                getSubscriptionsAction({ page: 1, limit: 25 }),
                getCashCollectionsAction({ page: 1, limit: 25 }),
              ]);
              if (sRes.ok) setSubs(sRes.data.data);
              if (cRes.ok) setCash(cRes.data.data);
            });
          }}
        />
      )}

      {/* Create / Edit Plan Modal */}
      <Modal
        open={!!planModal}
        onClose={() => setPlanModal(null)}
        title={
          planModal === "create"
            ? t("subscription.newPlan")
            : t("subscription.editPlan")
        }
        size="lg"
      >
        {planModal && (
          <AppForm
            key={planModal === "create" ? "create-plan" : planModal._id}
            schema={planModal === "create" ? createPlanSchema : editPlanSchema}
            defaultValues={
              planModal === "create"
                ? {
                    name: "",
                    code: "",
                    description: "",
                    priceMajor: "3000.00",
                    durationDays: "30",
                    maxBranches: "3",
                    maxStaff: "15",
                    monthlyOcrQuota: "200",
                    monthlyPrescriptionAiQuota: "150",
                    monthlyWhatsappQuota: "300",
                    featureOcr: true,
                    featureWhatsapp: true,
                    featureMultiBranch: true,
                    featureInventoryForecasting: true,
                    featureAiPrescriptionScanner: false,
                    featureMedicineProfitabilityAnalytics: false,
                    status: "active",
                  }
                : {
                    name: planModal.name,
                    code: planModal.code,
                    description: planModal.description ?? "",
                    priceMajor: minorToInput(planModal.priceMinor),
                    durationDays: String(planModal.durationDays),
                    maxBranches: String(planModal.maxBranches),
                    maxStaff: String(planModal.maxStaff),
                    monthlyOcrQuota: String(planModal.monthlyOcrQuota ?? 0),
                    monthlyPrescriptionAiQuota: String(
                      planModal.monthlyPrescriptionAiQuota ?? 150,
                    ),
                    monthlyWhatsappQuota: String(
                      planModal.monthlyWhatsappQuota ?? 0,
                    ),
                    featureOcr: Boolean(planModal.features?.ocr),
                    featureWhatsapp: Boolean(planModal.features?.whatsapp),
                    featureMultiBranch: Boolean(
                      planModal.features?.multiBranchAnalytics,
                    ),
                    featureInventoryForecasting:
                      planModal.features?.inventoryForecasting !== false,
                    featureAiPrescriptionScanner:
                      planModal.features?.aiPrescriptionScanner === true,
                    featureMedicineProfitabilityAnalytics:
                      planModal.features?.medicineProfitabilityAnalytics ===
                      true,
                    status: planModal.status,
                  }
            }
            components={COMPONENTS}
            buttonText={t("app.save")}
            onSubmit={onSubmitPlan}
            layoutClassName="grid grid-cols-1 gap-3 sm:grid-cols-2"
            fields={[
              { name: "name", type: "input", label: t("subscription.planName") },
              ...(planModal === "create"
                ? [
                    {
                      name: "code",
                      type: "input" as const,
                      label: t("subscription.planCode"),
                      props: { dir: "ltr", placeholder: "GOLD" },
                    },
                  ]
                : [
                    {
                      name: "status",
                      type: "select" as const,
                      label: t("app.status"),
                      props: {
                        options: [
                          { value: "active", label: t("status.active") },
                          { value: "archived", label: t("status.archived") },
                        ],
                      },
                    },
                  ]),
              {
                name: "priceMajor",
                type: "money",
                label: t("subscription.price"),
              },
              {
                name: "durationDays",
                type: "input",
                label: t("subscription.durationDays"),
                props: { type: "number", dir: "ltr" },
              },
              {
                name: "maxBranches",
                type: "input",
                label: t("subscription.maxBranches"),
                props: { type: "number", dir: "ltr" },
              },
              {
                name: "maxStaff",
                type: "input",
                label: t("subscription.maxStaff"),
                props: { type: "number", dir: "ltr" },
              },
              {
                name: "monthlyOcrQuota",
                type: "input",
                label: t("subscription.ocrQuota"),
                props: { type: "number", dir: "ltr" },
              },
              {
                name: "monthlyPrescriptionAiQuota",
                type: "input",
                label: t("subscription.prescriptionAiQuota"),
                props: { type: "number", dir: "ltr" },
              },
              {
                name: "monthlyWhatsappQuota",
                type: "input",
                label: t("subscription.whatsappQuota"),
                props: { type: "number", dir: "ltr" },
              },
              {
                name: "featureOcr",
                type: "checkbox",
                props: { label: t("subscription.featureOcr") },
              },
              {
                name: "featureWhatsapp",
                type: "checkbox",
                props: { label: t("subscription.featureWhatsapp") },
              },
              {
                name: "featureMultiBranch",
                type: "checkbox",
                props: { label: t("subscription.featureMultiBranch") },
              },
              {
                name: "featureInventoryForecasting",
                type: "checkbox",
                props: { label: t("subscription.featureForecasting") },
              },
              {
                name: "featureAiPrescriptionScanner",
                type: "checkbox",
                props: { label: t("subscription.featureAiPrescription") },
              },
              {
                name: "featureMedicineProfitabilityAnalytics",
                type: "checkbox",
                wrapperClassName: "sm:col-span-2",
                props: { label: t("subscription.featureProfitability") },
              },
            ]}
          />
        )}
      </Modal>

      {/* Assign Cash Subscription Modal */}
      <Modal
        open={assignOpen}
        onClose={() => {
          setAssignOpen(false);
          setAssignVoucher(null);
        }}
        title={t("subscription.recordCash")}
      >
        <AppForm
          schema={assignSchema}
          defaultValues={{
            ownerId: "",
            planId: "",
            amountMajor: "",
            referenceNote: "",
          }}
          components={COMPONENTS}
          buttonText={t("app.confirm")}
          onSubmit={onAssignSub}
          layoutClassName="space-y-3"
          fields={[
            {
              name: "ownerId",
              type: "select",
              label: t("roles.owner"),
              props: { options: ownerOptions },
            },
            {
              name: "planId",
              type: "select",
              label: t("subscription.planName"),
              props: { options: planOptions },
            },
            {
              name: "amountMajor",
              type: "money",
              label: t("owners.cashAmount"),
            },
            {
              name: "referenceNote",
              type: "input",
              label: t("owners.receiptNote"),
            },
          ]}
        >
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-foreground">
              {t("subscription.voucher")}
            </label>
            <input
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => setAssignVoucher(e.target.files?.[0] ?? null)}
              className="block w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
            />
          </div>
        </AppForm>
      </Modal>

      {/* Renew Cash Subscription Modal */}
      <Modal
        open={!!renewTarget}
        onClose={() => {
          setRenewTarget(null);
          setRenewVoucher(null);
        }}
        title={t("subscription.renewCash")}
      >
        {renewTarget && (
          <AppForm
            key={renewTarget._id}
            schema={renewSchema}
            defaultValues={{
              planId: "",
              durationDays: String(renewTarget.planSnapshot?.durationDays ?? 30),
              amountMajor: minorToInput(renewTarget.planSnapshot?.priceMinor ?? 0),
              referenceNote: "",
            }}
            components={COMPONENTS}
            buttonText={t("app.confirm")}
            onSubmit={onRenewSub}
            layoutClassName="space-y-3"
            fields={[
              {
                name: "planId",
                type: "select",
                label: `${t("subscription.planName")} (${t("app.optional")})`,
                props: { options: planOptions },
              },
              {
                name: "durationDays",
                type: "input",
                label: t("subscription.durationDays"),
                props: { type: "number", dir: "ltr" },
              },
              {
                name: "amountMajor",
                type: "money",
                label: t("owners.cashAmount"),
              },
              {
                name: "referenceNote",
                type: "input",
                label: t("owners.receiptNote"),
              },
            ]}
          >
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-foreground">
                {t("subscription.voucher")}
              </label>
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => setRenewVoucher(e.target.files?.[0] ?? null)}
                className="block w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
              />
            </div>
          </AppForm>
        )}
      </Modal>

      {/* Suspend / Activate Reason Dialog */}
      <ReasonDialog
        open={!!statusTarget}
        onClose={() => setStatusTarget(null)}
        title={
          statusTarget?.effectiveStatus === "suspended"
            ? t("subscription.confirmActivate")
            : t("subscription.confirmSuspend")
        }
        label={t("app.reason")}
        confirmText={t("app.confirm")}
        required={false}
        onConfirm={onToggleSubStatus}
      />

      {/* Explicitly Confirmed Plan Feature Sync Dialog */}
      <ReasonDialog
        open={!!syncPlanTarget}
        onClose={() => setSyncPlanTarget(null)}
        title={
          syncPlanTarget
            ? `${t("subscription.syncSubscribers")} — ${syncPlanTarget.name}`
            : t("subscription.syncSubscribers")
        }
        label={t("subscription.syncSubscribersDesc")}
        confirmText={t("app.confirm")}
        required={false}
        onConfirm={onSyncPlanSubscribers}
      />
    </div>
  );
}
