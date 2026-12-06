"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FiEdit2, FiMapPin, FiPlus, FiPower } from "react-icons/fi";
import AppButton from "@/components/shared/app-button/AppButton";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import Money from "@/components/shared/money/Money";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import Modal from "@/components/shared/modal/Modal";
import AppForm from "@/components/shared/app-form/AppForm";
import AppInput from "@/components/shared/app-input/AppInput";
import AppTextarea from "@/components/shared/app-textarea/AppTextarea";
import { useT } from "@/i18n/LocaleProvider";
import { useSingleFlight } from "@/hooks/useSingleFlight";
import { invalidateAfterMutation } from "@/lib/cacheInvalidation";
import $SCHEMAS_REPOSITORY from "@/schemas/schemas.repo";
import {
  createBranchAction,
  getBranchesAction,
  setBranchStatusAction,
  updateBranchAction,
} from "@/services/actions/branches.action";
import { confirmDialog, notify } from "@/services/utils/helpers/alerts";
import type { BranchSummary } from "@/services/types/auth_interface";
import type { BranchComparisonRow } from "@/services/types/branch_interface";

const COMPONENTS = { input: AppInput, textarea: AppTextarea };

export default function BranchesView({
  initialBranches,
  comparison,
  canCompare,
}: {
  initialBranches: BranchSummary[];
  comparison: BranchComparisonRow[];
  canCompare: boolean;
}) {
  const { t } = useT();
  const router = useRouter();
  const [branches, setBranches] = useState(initialBranches);
  const [modal, setModal] = useState<"create" | BranchSummary | null>(null);
  const [pending, startTransition] = useTransition();
  const singleFlight = useSingleFlight();

  const schema = useMemo(() => $SCHEMAS_REPOSITORY.Pharmacy.branchSchema(t), [t]);

  const reload = () => {
    invalidateAfterMutation("branch_mutated");
    startTransition(async () => {
      const res = await getBranchesAction({ limit: 100 });
      if (res.ok) setBranches(res.data.data.data);
      router.refresh();
    });
  };

  const onSubmit = async (values: {
    name: string;
    address: string;
    phone: string;
    receiptHeader?: string;
    receiptFooter?: string;
  }) => {
    const payload = {
      name: values.name.trim(),
      address: values.address.trim(),
      phone: values.phone.trim(),
      receiptHeader: values.receiptHeader?.trim() || undefined,
      receiptFooter: values.receiptFooter?.trim() || undefined,
    };
    if (modal === "create") {
      const res = await createBranchAction(payload);
      if (!res.ok) {
        notify.apiError(res.error);
        return false;
      }
      notify.success(t("app.createdSuccess"));
    } else if (modal) {
      const res = await updateBranchAction(modal._id, payload);
      if (!res.ok) {
        notify.apiError(res.error);
        return false;
      }
      notify.success(t("app.updatedSuccess"));
    }
    setModal(null);
    reload();
    return true;
  };

  const onToggleStatus = async (b: BranchSummary) => {
    if (singleFlight.isInFlight(`branch-status:${b._id}`)) return;
    const next = b.status === "active" ? "inactive" : "active";
    const ok = await confirmDialog({
      title: b.name,
      text: t("branch.confirmStatus"),
      confirmText: t("app.confirm"),
      cancelText: t("app.cancel"),
      danger: next === "inactive",
    });
    if (!ok) return;
    void singleFlight.run(`branch-status:${b._id}`, () =>
      new Promise<void>((resolve) => {
        startTransition(async () => {
          try {
            const res = await setBranchStatusAction(b._id, next);
            if (!res.ok) return notify.apiError(res.error);
            notify.success(t("app.updatedSuccess"));
            reload();
          } finally {
            resolve();
          }
        });
      }),
    );
  };

  const cmpColumns: Column<BranchComparisonRow>[] = [
    {
      key: "branchName",
      header: t("purchase.branch"),
      cell: (r) => <span className="font-semibold">{r.branchName}</span>,
    },
    {
      key: "sales",
      header: t("dashboard.totalSales"),
      cell: (r) => <Money minor={r.cashSalesMinor} />,
    },
    {
      key: "grossProfit",
      header: t("dashboard.grossProfit"),
      cell: (r) => <Money minor={r.grossProfitMinor} tone="deposit" />,
    },
    {
      key: "netProfit",
      header: t("dashboard.netProfit"),
      cell: (r) => <Money minor={r.netProfitMinor} tone="auto" />,
    },
    {
      key: "inventory",
      header: t("dashboard.inventoryValue"),
      cell: (r) => <Money minor={r.inventoryValueMinor} />,
    },
  ];

  return (
    <div className="space-y-6 p-4 lg:p-6">
      <div className="flex justify-end">
        <AppButton onClick={() => setModal("create")}>
          <FiPlus className="size-4" />
          {t("branch.newBranch")}
        </AppButton>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {branches.map((b) => (
          <div
            key={b._id}
            className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-card p-5 shadow-sm"
          >
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                    <FiMapPin className="size-5" />
                  </span>
                  <div>
                    <h3 className="font-bold">{b.name}</h3>
                    <p className="num text-xs text-muted-foreground">
                      {b.phone || "—"}
                    </p>
                  </div>
                </div>
                <StatusBadge value={b.status} />
              </div>
              <p className="text-xs text-muted-foreground">{b.address}</p>
              {b.hasOpenShift && (
                <StatusBadge
                  value="open"
                  label={`${t("branch.openShiftBadge")}${b.activeShift?.employeeName ? ` · ${b.activeShift.employeeName}` : ""}`}
                />
              )}
            </div>

            <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
              <span>
                {t("nav.staff")}:{" "}
                <strong className="num">{b.staffCount ?? 0}</strong>
              </span>
              <div className="flex items-center gap-1.5">
                <AppButton
                  size="sm"
                  variant="outline"
                  onClick={() => setModal(b)}
                >
                  <FiEdit2 className="size-3.5" />
                  {t("app.edit")}
                </AppButton>
                <AppButton
                  size="sm"
                  variant="outline"
                  loading={pending}
                  onClick={() => onToggleStatus(b)}
                >
                  <FiPower className="size-3.5" />
                </AppButton>
              </div>
            </div>
          </div>
        ))}
      </div>

      {canCompare ? (
        comparison.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-base font-bold">
              {t("dashboard.branchComparison")} ({t("period.this_month")})
            </h2>
            <DataTable
              columns={cmpColumns}
              rows={comparison}
              rowKey={(r) => r.branchId}
            />
          </div>
        )
      ) : (
        <div className="rounded-2xl border border-border bg-muted/40 p-4 text-xs text-muted-foreground">
          {t("branch.noCompareFeature")}
        </div>
      )}

      <Modal
        open={!!modal}
        onClose={() => setModal(null)}
        title={
          modal === "create" ? t("branch.newBranch") : t("branch.editBranch")
        }
      >
        {modal && (
          <AppForm
            key={modal === "create" ? "create-branch" : modal._id}
            schema={schema}
            draft={{
              formType: "branch",
              draftId: modal === "create" ? "new" : `edit_${modal._id}`,
            }}
            defaultValues={
              modal === "create"
                ? {
                    name: "",
                    address: "",
                    phone: "",
                    receiptHeader: "",
                    receiptFooter: "",
                  }
                : {
                    name: modal.name,
                    address: modal.address ?? "",
                    phone: modal.phone ?? "",
                    receiptHeader: modal.receiptHeader ?? "",
                    receiptFooter: modal.receiptFooter ?? "",
                  }
            }
            components={COMPONENTS}
            buttonText={t("app.save")}
            onSubmit={onSubmit}
            layoutClassName="space-y-3"
            fields={[
              { name: "name", type: "input", label: t("branch.name") },
              { name: "address", type: "input", label: t("branch.address") },
              {
                name: "phone",
                type: "input",
                label: t("branch.phone"),
                props: { dir: "ltr" },
              },
              {
                name: "receiptHeader",
                type: "textarea",
                label: t("branch.receiptHeader"),
              },
              {
                name: "receiptFooter",
                type: "textarea",
                label: t("branch.receiptFooter"),
              },
            ]}
          />
        )}
      </Modal>
    </div>
  );
}
