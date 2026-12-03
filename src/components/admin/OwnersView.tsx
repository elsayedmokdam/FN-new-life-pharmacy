"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { FiEdit2, FiEye, FiPlus, FiPower } from "react-icons/fi";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import SearchInput from "@/components/shared/search-input/SearchInput";
import FilterSelect from "@/components/shared/filter-select/FilterSelect";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import AppForm from "@/components/shared/app-form/AppForm";
import AppInput from "@/components/shared/app-input/AppInput";
import AppMoneyInput from "@/components/shared/app-money-input/AppMoneyInput";
import AppSelectOptions from "@/components/shared/app-select-options/AppSelectOptions";
import { useT } from "@/i18n/LocaleProvider";
import { formatDate } from "@/lib/format";
import { formatMinor, parseMinor } from "@/lib/money";
import $SCHEMAS_REPOSITORY from "@/schemas/schemas.repo";
import {
  createOwnerAction,
  getOwnerAction,
  getOwnersAction,
  setOwnerStatusAction,
  updateOwnerAction,
} from "@/services/actions/owners.action";
import { confirmDialog, notify } from "@/services/utils/helpers/alerts";
import type { Paginated } from "@/services/types/api_interface";
import type { OwnerDetail, OwnerRow } from "@/services/types/owner_interface";
import type { SubscriptionPlan } from "@/services/types/subscription_interface";

const COMPONENTS = {
  input: AppInput,
  money: AppMoneyInput,
  select: AppSelectOptions,
};

export default function OwnersView({
  initial,
  plans,
}: {
  initial: Paginated<OwnerRow>;
  plans: SubscriptionPlan[];
}) {
  const { t, locale } = useT();
  const [data, setData] = useState(initial);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sort, setSort] = useState("createdAt:desc");
  const [pending, startTransition] = useTransition();
  const first = useRef(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<OwnerRow | null>(null);
  const [detail, setDetail] = useState<OwnerDetail | null>(null);

  const createSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Admin.createOwnerSchema(t),
    [t],
  );
  const editSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Admin.updateOwnerSchema(t),
    [t],
  );

  const refresh = (nextPage = page) => {
    startTransition(async () => {
      const res = await getOwnersAction({
        page: nextPage,
        limit: 20,
        sort,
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
  }, [page, search, statusFilter, sort]);

  const onCreate = async (values: any) => {
    const cashMinor = values.cashAmountMajor
      ? parseMinor(values.cashAmountMajor)
      : null;
    const res = await createOwnerAction({
      fullName: values.fullName.trim(),
      email: values.email.trim(),
      phone: values.phone?.trim() || undefined,
      businessName: values.businessName?.trim() || undefined,
      password: values.password,
      confirmPassword: values.confirmPassword,
      ...(values.planId && cashMinor && cashMinor > 0
        ? {
            planId: values.planId,
            cashCollectedMinor: cashMinor,
            paymentMethod: "cash",
            referenceNote: values.referenceNote?.trim() || undefined,
          }
        : {}),
    });
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("app.createdSuccess"));
    setCreateOpen(false);
    refresh(1);
  };

  const onEdit = async (values: {
    fullName: string;
    email: string;
    phone: string;
  }) => {
    if (!editing) return;
    const res = await updateOwnerAction(editing._id, {
      fullName: values.fullName.trim(),
      email: values.email.trim(),
      phone: values.phone?.trim() || undefined,
    });
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("app.updatedSuccess"));
    setEditing(null);
    refresh();
  };

  const onToggleStatus = async (row: OwnerRow) => {
    const next = row.status === "active" ? "inactive" : "active";
    const ok = await confirmDialog({
      title: row.fullName,
      text:
        next === "inactive"
          ? t("owners.confirmDeactivate")
          : t("owners.confirmActivate"),
      confirmText: t("app.confirm"),
      cancelText: t("app.cancel"),
      danger: next === "inactive",
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await setOwnerStatusAction(row._id, next);
      if (!res.ok) return notify.apiError(res.error);
      notify.success(t("app.updatedSuccess"));
      refresh();
    });
  };

  const onOpenDetail = (id: string) => {
    startTransition(async () => {
      const res = await getOwnerAction(id);
      if (!res.ok) return notify.apiError(res.error);
      setDetail(res.data.data);
    });
  };

  const planOptions = [
    { label: t("owners.selectPlan"), value: "" },
    ...plans.map((p) => ({
      label: `${p.name} (${formatMinor(p.priceMinor)} ${p.currency})`,
      value: p._id,
    })),
  ];

  const columns: Column<OwnerRow>[] = [
    {
      key: "fullName",
      header: t("owners.fullName"),
      sortKey: "fullName",
      cell: (r) => (
        <div>
          <div className="font-semibold">{r.fullName}</div>
          <div className="num text-xs text-muted-foreground">
            {r.phone || "—"}
          </div>
        </div>
      ),
    },
    {
      key: "email",
      header: t("auth.email"),
      sortKey: "email",
      cell: (r) => (
        <span dir="ltr" className="text-xs">
          {r.email}
        </span>
      ),
    },
    {
      key: "branches",
      header: t("nav.branches"),
      align: "center",
      cell: (r) => <span className="num font-semibold">{r.branchesCount}</span>,
    },
    {
      key: "staff",
      header: t("nav.staff"),
      align: "center",
      cell: (r) => <span className="num font-semibold">{r.staffCount}</span>,
    },
    {
      key: "subscription",
      header: t("nav.subscriptions"),
      cell: (r) =>
        r.subscription ? (
          <div>
            <StatusBadge
              value={r.subscription.status}
              label={`${r.subscription.planName ?? ""} · ${t(`status.${r.subscription.status}`)}`}
            />
            <div className="mt-0.5 text-[11px] text-muted-foreground">
              {formatDate(r.subscription.expiresAt, locale)}
            </div>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: "status",
      header: t("app.status"),
      sortKey: "status",
      cell: (r) => <StatusBadge value={r.status} />,
    },
    {
      key: "actions",
      header: t("app.actions"),
      align: "end",
      cell: (r) => (
        <div className="flex justify-end gap-1.5">
          <AppButton
            size="sm"
            variant="ghost"
            onClick={() => onOpenDetail(r._id)}
          >
            <FiEye className="size-3.5" />
          </AppButton>
          <AppButton
            size="sm"
            variant="outline"
            onClick={() => setEditing(r)}
          >
            <FiEdit2 className="size-3.5" />
          </AppButton>
          <AppButton
            size="sm"
            variant="outline"
            onClick={() => onToggleStatus(r)}
          >
            <FiPower className="size-3.5" />
          </AppButton>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4 p-4 lg:p-6">
      <DataTable
        columns={columns}
        rows={data.data}
        rowKey={(r) => r._id}
        loading={pending}
        sort={sort}
        onSort={(s) => {
          setPage(1);
          setSort(s);
        }}
        storageKey="admin-owners"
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
            <AppButton onClick={() => setCreateOpen(true)}>
              <FiPlus className="size-4" />
              {t("owners.newOwner")}
            </AppButton>
          </div>
        }
      />

      <TablePagination meta={data.meta} onPage={setPage} />

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t("owners.newOwner")}
        size="lg"
      >
        <AppForm
          schema={createSchema}
          defaultValues={{
            fullName: "",
            businessName: "",
            email: "",
            phone: "",
            password: "",
            confirmPassword: "",
            planId: "",
            cashAmountMajor: "",
            referenceNote: "",
          }}
          components={COMPONENTS}
          buttonText={t("app.create")}
          onSubmit={onCreate}
          layoutClassName="grid grid-cols-1 gap-3 sm:grid-cols-2"
          fields={[
            { name: "fullName", type: "input", label: t("owners.fullName") },
            {
              name: "businessName",
              type: "input",
              label: t("owners.businessName"),
            },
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
              name: "password",
              type: "input",
              label: t("auth.password"),
              props: { type: "password", dir: "ltr" },
            },
            {
              name: "confirmPassword",
              type: "input",
              label: t("auth.confirmPassword"),
              props: { type: "password", dir: "ltr" },
            },
            {
              name: "planId",
              type: "select",
              label: t("owners.initialSubscription"),
              props: { options: planOptions },
            },
            {
              name: "cashAmountMajor",
              type: "money",
              label: t("owners.cashAmount"),
            },
            {
              name: "referenceNote",
              type: "input",
              label: t("owners.receiptNote"),
              wrapperClassName: "sm:col-span-2",
            },
          ]}
        />
      </Modal>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={t("owners.editOwner")}
      >
        {editing && (
          <AppForm
            key={editing._id}
            schema={editSchema}
            defaultValues={{
              fullName: editing.fullName,
              email: editing.email,
              phone: editing.phone ?? "",
            }}
            components={COMPONENTS}
            buttonText={t("app.save")}
            onSubmit={onEdit}
            layoutClassName="space-y-3"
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
            ]}
          />
        )}
      </Modal>

      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={t("owners.details")}
        size="lg"
      >
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 p-3">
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
                {t("nav.branches")} ({detail.branches.length})
              </h4>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {detail.branches.map((b) => (
                  <div
                    key={b._id}
                    className="flex items-center justify-between rounded-xl border border-border p-2.5 text-xs"
                  >
                    <div>
                      <div className="font-semibold">{b.name}</div>
                      <div className="text-muted-foreground">{b.address}</div>
                    </div>
                    <StatusBadge value={b.status} />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase text-muted-foreground">
                {t("nav.subscriptions")} ({detail.subscriptions.length})
              </h4>
              <div className="space-y-1.5">
                {detail.subscriptions.map((s) => (
                  <div
                    key={s._id}
                    className="flex items-center justify-between rounded-xl border border-border p-2.5 text-xs"
                  >
                    <div>
                      <span className="font-semibold">
                        {s.planSnapshot?.name || "—"}
                      </span>{" "}
                      · {t("subscription.expiresAt")}:{" "}
                      {formatDate(s.expiresAt, locale)}
                    </div>
                    <StatusBadge value={s.effectiveStatus} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
