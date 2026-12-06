"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { FiEdit2, FiEye, FiKey, FiPlus, FiPower } from "react-icons/fi";
import SegmentedTabs from "@/components/shared/segmented-tabs/SegmentedTabs";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import StaffPayrollPanel from "./StaffPayrollPanel";
import StaffApprovalsPanel from "./StaffApprovalsPanel";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import SearchInput from "@/components/shared/search-input/SearchInput";
import FilterSelect from "@/components/shared/filter-select/FilterSelect";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import AppForm from "@/components/shared/app-form/AppForm";
import AppInput from "@/components/shared/app-input/AppInput";
import { useT } from "@/i18n/LocaleProvider";
import { formatDateTime } from "@/lib/format";
import { formatRate, parseRateBps } from "@/lib/money";
import $SCHEMAS_REPOSITORY from "@/schemas/schemas.repo";
import {
  createStaffAction,
  getStaffListAction,
  getStaffMemberAction,
  resetStaffPasswordAction,
  setStaffStatusAction,
  updateStaffAction,
} from "@/services/actions/staff.action";
import { confirmDialog, notify } from "@/services/utils/helpers/alerts";
import type { Paginated } from "@/services/types/api_interface";
import type { BranchSummary, StaffPermissions } from "@/services/types/auth_interface";
import type { StaffDetail, StaffMember } from "@/services/types/staff_interface";

const COMPONENTS = { input: AppInput };

const DEFAULT_PERMS: StaffPermissions = {
  canProcessReturns: false,
  canApplyDiscounts: false,
  maxDiscountBps: 500,
  canApprovePurchases: false,
  canRecordDrawerExpenses: false,
  canPerformStockAdjustments: false,
  canViewPurchases: true,
  canCreatePurchases: true,
  canUsePurchaseOcr: true,
  canUsePurchaseScanner: true,
  canEditPurchases: true,
  canRejectPurchases: false,
  canCreatePurchaseReturns: false,
  canApprovePurchaseReturns: false,
  canAccessPos: true,
  canCreateSales: true,
  canUseAiPrescriptionScanner: true,
  canRecordMultiMethodPayments: true,
  canApproveDiscounts: false,
  canApproveReturns: false,
  canViewSalesHistory: true,
  canViewMedicines: true,
  canViewReferenceCatalog: true,
  canCreateMedicines: false,
  canEditMedicines: false,
  canRegisterBarcodes: false,
  canImportCatalog: false,
  canVerifyMedicines: false,
  canViewInventory: true,
  canViewBatches: true,
  canViewStockAlerts: true,
  canRequestTransfers: true,
  canApproveTransfers: false,
  canViewCustomers: true,
  canCreateCustomers: true,
  canEditCustomers: true,
  canViewCustomerHistory: true,
  canViewCustomerBalances: true,
  canViewCustomerLedger: true,
  canRecordCustomerCollections: true,
  canSearchCrossBranch: true,
  canManageTransfers: false,
  canViewSalesReports: false,
  canViewPurchaseReports: false,
  canViewProfitReports: false,
  canViewRefunds: false,
  canViewSupplierCredits: false,
  canExportReports: false,
  canPerformDailyClosing: false,
  canViewDailyFinancialReports: false,
  canReopenDailyClosing: false,
  canManageSettings: false,
};

type BoolPermKey = Exclude<keyof StaffPermissions, "maxDiscountBps">;

const PERMISSION_GROUPS: Array<{
  catKey: string;
  keys: BoolPermKey[];
}> = [
  {
    catKey: "staff.cat.purchasing",
    keys: [
      "canViewPurchases",
      "canCreatePurchases",
      "canUsePurchaseOcr",
      "canUsePurchaseScanner",
      "canEditPurchases",
      "canApprovePurchases",
      "canRejectPurchases",
      "canCreatePurchaseReturns",
      "canApprovePurchaseReturns",
    ],
  },
  {
    catKey: "staff.cat.sales",
    keys: [
      "canAccessPos",
      "canCreateSales",
      "canUseAiPrescriptionScanner",
      "canRecordMultiMethodPayments",
      "canApplyDiscounts",
      "canApproveDiscounts",
      "canProcessReturns",
      "canApproveReturns",
      "canViewSalesHistory",
    ],
  },
  {
    catKey: "staff.cat.medicines",
    keys: [
      "canViewMedicines",
      "canViewReferenceCatalog",
      "canCreateMedicines",
      "canEditMedicines",
      "canRegisterBarcodes",
      "canImportCatalog",
      "canVerifyMedicines",
    ],
  },
  {
    catKey: "staff.cat.inventory",
    keys: [
      "canViewInventory",
      "canViewBatches",
      "canPerformStockAdjustments",
      "canViewStockAlerts",
      "canRequestTransfers",
      "canApproveTransfers",
    ],
  },
  {
    catKey: "staff.cat.customers",
    keys: [
      "canViewCustomers",
      "canCreateCustomers",
      "canEditCustomers",
      "canViewCustomerHistory",
      "canViewCustomerBalances",
      "canViewCustomerLedger",
      "canRecordCustomerCollections",
    ],
  },
  {
    catKey: "staff.cat.branches",
    keys: ["canSearchCrossBranch", "canManageTransfers"],
  },
  {
    catKey: "staff.cat.financial",
    keys: [
      "canViewSalesReports",
      "canViewPurchaseReports",
      "canViewProfitReports",
      "canViewRefunds",
      "canViewSupplierCredits",
      "canExportReports",
      "canPerformDailyClosing",
      "canViewDailyFinancialReports",
      "canReopenDailyClosing",
    ],
  },
  {
    catKey: "staff.cat.admin",
    keys: ["canRecordDrawerExpenses", "canManageSettings"],
  },
];

export default function StaffView({
  initial,
  branches,
}: {
  initial: Paginated<StaffMember>;
  branches: BranchSummary[];
}) {
  const { t, locale } = useT();
  const [data, setData] = useState(initial);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [staffTab, setStaffTab] = useState<"directory" | "payroll" | "approvals">(
    "directory",
  );
  const [pending, startTransition] = useTransition();
  const first = useRef(true);

  const [modal, setModal] = useState<"create" | StaffMember | null>(null);
  const [selectedBranches, setSelectedBranches] = useState<string[]>([]);
  const [perms, setPerms] = useState<StaffPermissions>(DEFAULT_PERMS);
  const [resetTarget, setResetTarget] = useState<StaffMember | null>(null);
  const [detail, setDetail] = useState<StaffDetail | null>(null);

  const createSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Pharmacy.createStaffSchema(t),
    [t],
  );
  const updateSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Pharmacy.updateStaffSchema(t),
    [t],
  );
  const resetPwSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Auth.resetPasswordSchema(t),
    [t],
  );

  const refresh = (nextPage = page) => {
    startTransition(async () => {
      const res = await getStaffListAction({
        page: nextPage,
        limit: 20,
        search: search || undefined,
        status: statusFilter || undefined,
      });
      if (res.ok) setData(res.data.data);
      else notify.apiError(res.error);
    });
  };

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    refresh(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, search, statusFilter]);

  const openCreate = () => {
    setSelectedBranches(branches[0] ? [branches[0]._id] : []);
    setPerms(DEFAULT_PERMS);
    setModal("create");
  };

  const openEdit = (m: StaffMember) => {
    setSelectedBranches(m.branches?.map((b) => b._id) ?? []);
    setPerms({ ...DEFAULT_PERMS, ...(m.permissions ?? {}) });
    setModal(m);
  };

  const toggleBranch = (id: string) =>
    setSelectedBranches((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  const onSubmitStaff = async (values: any) => {
    if (!selectedBranches.length) {
      notify.error(t("val.selectBranch"));
      return;
    }
    const maxDiscountBps = perms.canApplyDiscounts
      ? (parseRateBps(values.maxDiscountPct) ?? 0)
      : 0;
    const permissions: StaffPermissions = { ...perms, maxDiscountBps };

    if (modal === "create") {
      const res = await createStaffAction({
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        phone: values.phone?.trim() || undefined,
        password: values.password,
        confirmPassword: values.confirmPassword,
        branchIds: selectedBranches,
        permissions,
      });
      if (!res.ok) {
        notify.apiError(res.error);
        return false;
      }
      notify.success(t("app.createdSuccess"));
    } else if (modal) {
      const res = await updateStaffAction(modal._id, {
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        phone: values.phone?.trim() || undefined,
        branchIds: selectedBranches,
        permissions,
      });
      if (!res.ok) {
        notify.apiError(res.error);
        return false;
      }
      notify.success(t("app.updatedSuccess"));
    }
    setModal(null);
    refresh();
    return true;
  };

  const onToggleStatus = async (m: StaffMember) => {
    const next = m.status === "active" ? "inactive" : "active";
    const ok = await confirmDialog({
      title: m.fullName,
      text: t("staff.confirmStatus"),
      confirmText: t("app.confirm"),
      cancelText: t("app.cancel"),
      danger: next === "inactive",
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await setStaffStatusAction(m._id, next);
      if (!res.ok) return notify.apiError(res.error);
      notify.success(t("app.updatedSuccess"));
      refresh();
    });
  };

  const onResetPassword = async (values: {
    newPassword: string;
    confirmPassword: string;
  }) => {
    if (!resetTarget) return;
    const res = await resetStaffPasswordAction(resetTarget._id, values);
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("app.updatedSuccess"));
    setResetTarget(null);
  };

  const openDetail = (id: string) => {
    startTransition(async () => {
      const res = await getStaffMemberAction(id);
      if (!res.ok) return notify.apiError(res.error);
      setDetail(res.data.data);
    });
  };

  const columns: Column<StaffMember>[] = [
    {
      key: "fullName",
      header: t("owners.fullName"),
      cell: (s) => (
        <div>
          <div className="font-semibold">{s.fullName}</div>
          <div className="text-xs text-muted-foreground" dir="ltr">
            {s.email}
          </div>
        </div>
      ),
    },
    {
      key: "branches",
      header: t("nav.branches"),
      cell: (s) => (
        <div className="flex flex-wrap gap-1">
          {s.branches?.map((b) => (
            <StatusBadge key={b._id} value="owner" label={b.name} />
          ))}
        </div>
      ),
    },
    {
      key: "permissions",
      header: t("staff.permissions"),
      cell: (s) => (
        <div className="flex flex-wrap gap-1">
          {s.permissions?.canProcessReturns && (
            <StatusBadge value="info" label={t("staff.canProcessReturns")} />
          )}
          {s.permissions?.canApplyDiscounts && (
            <StatusBadge
              value="info"
              label={`${t("staff.canApplyDiscounts")} (${formatRate(s.permissions.maxDiscountBps)}%)`}
            />
          )}
          {s.permissions?.canApprovePurchases && (
            <StatusBadge
              value="warning"
              label={t("staff.canApprovePurchases")}
            />
          )}
          {s.permissions?.canRecordDrawerExpenses && (
            <StatusBadge
              value="manual"
              label={t("staff.canRecordDrawerExpenses")}
            />
          )}
          {s.permissions?.canPerformStockAdjustments && (
            <StatusBadge
              value="manual"
              label={t("staff.canPerformStockAdjustments")}
            />
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: t("app.status"),
      cell: (s) => <StatusBadge value={s.status} />,
    },
    {
      key: "actions",
      header: t("app.actions"),
      align: "end",
      cell: (s) => (
        <div className="flex justify-end gap-1.5">
          <AppButton size="sm" variant="ghost" onClick={() => openDetail(s._id)}>
            <FiEye className="size-3.5" />
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={() => openEdit(s)}>
            <FiEdit2 className="size-3.5" />
          </AppButton>
          <AppButton
            size="sm"
            variant="outline"
            title={t("staff.resetPassword")}
            onClick={() => setResetTarget(s)}
          >
            <FiKey className="size-3.5" />
          </AppButton>
          <AppButton
            size="sm"
            variant="outline"
            onClick={() => onToggleStatus(s)}
          >
            <FiPower className="size-3.5" />
          </AppButton>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4 p-4 lg:p-6">
      <SegmentedTabs
        value={staffTab}
        onChange={setStaffTab}
        options={[
          { value: "directory", label: t("staff.directoryTab") },
          { value: "payroll", label: t("staff.payrollTab") },
          { value: "approvals", label: t("staff.approvalsTab") },
        ]}
      />

      {staffTab === "payroll" ? (
        <StaffPayrollPanel />
      ) : staffTab === "approvals" ? (
        <StaffApprovalsPanel />
      ) : (
        <>
      <DataTable
        columns={columns}
        rows={data.data}
        rowKey={(r) => r._id}
        loading={pending}
        storageKey="owner-staff"
        toolbar={
          <div className="flex flex-1 flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput
                value={search}
                onChange={(v) => {
                  setPage(1);
                  setSearch(v);
                }}
                placeholder={t("app.search")}
              />
              <FilterSelect
                value={statusFilter}
                onChange={(v) => {
                  setPage(1);
                  setStatusFilter(v);
                }}
                allLabel={t("app.all")}
                options={[
                  { value: "active", label: t("status.active") },
                  { value: "inactive", label: t("status.inactive") },
                ]}
              />
            </div>
            <AppButton onClick={openCreate}>
              <FiPlus className="size-4" />
              {t("staff.newStaff")}
            </AppButton>
          </div>
        }
      />

      <TablePagination meta={data.meta} onPage={setPage} />
        </>
      )}

      {/* Create / Edit Staff Modal */}
      <Modal
        open={!!modal}
        onClose={() => setModal(null)}
        title={
          modal === "create" ? t("staff.newStaff") : t("staff.editStaff")
        }
        size="lg"
      >
        {modal && (
          <AppForm
            key={modal === "create" ? "create-staff" : modal._id}
            schema={modal === "create" ? createSchema : updateSchema}
            draft={{
              formType: "staff_member",
              draftId: modal === "create" ? "new" : `edit_${modal._id}`,
            }}
            defaultValues={
              modal === "create"
                ? {
                    fullName: "",
                    email: "",
                    phone: "",
                    password: "",
                    confirmPassword: "",
                    maxDiscountPct: "5.00",
                  }
                : {
                    fullName: modal.fullName,
                    email: modal.email,
                    phone: modal.phone ?? "",
                    maxDiscountPct: formatRate(
                      modal.permissions?.maxDiscountBps ?? 500,
                    ),
                  }
            }
            components={COMPONENTS}
            buttonText={t("app.save")}
            onSubmit={onSubmitStaff}
            layoutClassName="grid grid-cols-1 gap-3 sm:grid-cols-2"
            fields={[
              { name: "fullName", type: "input", label: t("owners.fullName") },
              {
                name: "email",
                type: "input",
                label: t("auth.email"),
                props: { type: "email", dir: "ltr" },
              },
              {
                name: "phone",
                type: "input",
                label: t("owners.phone"),
                props: { dir: "ltr" },
              },
              {
                name: "maxDiscountPct",
                type: "input",
                label: t("staff.maxDiscountPct"),
                props: { dir: "ltr", placeholder: "5.00" },
              },
              ...(modal === "create"
                ? [
                    {
                      name: "password",
                      type: "input" as const,
                      label: t("auth.password"),
                      props: { type: "password", dir: "ltr" },
                    },
                    {
                      name: "confirmPassword",
                      type: "input" as const,
                      label: t("auth.confirmPassword"),
                      props: { type: "password", dir: "ltr" },
                    },
                  ]
                : []),
            ]}
          >
            <div className="space-y-3 pt-2">
              <div>
                <div className="mb-2 text-xs font-bold">
                  {t("staff.assignedBranches")} *
                </div>
                <div className="flex flex-wrap gap-2">
                  {branches.map((b) => (
                    <label
                      key={b._id}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border px-3 py-2 text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={selectedBranches.includes(b._id)}
                        onChange={() => toggleBranch(b._id)}
                        className="accent-main-color"
                      />
                      <span>{b.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-bold">
                  {t("staff.permissions")}
                </div>
                <div className="max-h-72 space-y-2.5 overflow-y-auto pe-1">
                  {PERMISSION_GROUPS.map((group) => (
                    <div
                      key={group.catKey}
                      className="rounded-xl border border-border bg-muted/20 p-3"
                    >
                      <div className="mb-2 text-[11px] font-bold text-main-color">
                        {t(group.catKey)}
                      </div>
                      <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                        {group.keys.map((key) => (
                          <label
                            key={key}
                            className="inline-flex cursor-pointer items-center gap-2"
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(perms[key])}
                              onChange={(e) =>
                                setPerms((p) => ({
                                  ...p,
                                  [key]: e.target.checked,
                                }))
                              }
                              className="accent-main-color"
                            />
                            <span>{t(`staff.${key}`)}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </AppForm>
        )}
      </Modal>

      {/* Reset Staff Password Modal */}
      <Modal
        open={!!resetTarget}
        onClose={() => setResetTarget(null)}
        title={`${t("staff.resetPassword")} — ${resetTarget?.fullName ?? ""}`}
      >
        {resetTarget && (
          <AppForm
            key={resetTarget._id}
            schema={resetPwSchema}
            defaultValues={{ newPassword: "", confirmPassword: "" }}
            components={COMPONENTS}
            buttonText={t("app.confirm")}
            onSubmit={onResetPassword}
            layoutClassName="space-y-3"
            fields={[
              {
                name: "newPassword",
                type: "input",
                label: t("auth.newPassword"),
                props: { type: "password", dir: "ltr" },
              },
              {
                name: "confirmPassword",
                type: "input",
                label: t("auth.confirmPassword"),
                props: { type: "password", dir: "ltr" },
              },
            ]}
          />
        )}
      </Modal>

      {/* Staff Detail & Recent Activity Modal */}
      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={t("staff.details")}
        size="lg"
      >
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 p-3">
              <div>
                <div className="font-bold">{detail.fullName}</div>
                <div className="text-xs text-muted-foreground" dir="ltr">
                  {detail.email} {detail.phone ? `· ${detail.phone}` : ""}
                </div>
              </div>
              <StatusBadge value={detail.status} />
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase text-muted-foreground">
                {t("staff.recentActivity")}
              </h4>
              <div className="max-h-64 space-y-1.5 overflow-y-auto">
                {detail.recentActivity?.length ? (
                  detail.recentActivity.map((a) => (
                    <div
                      key={a._id}
                      className="flex items-center justify-between rounded-xl border border-border px-3 py-2 text-xs"
                    >
                      <span className="font-mono font-semibold">{a.action}</span>
                      <span className="text-muted-foreground">
                        {formatDateTime(a.createdAt, locale)}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {t("app.noData")}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
