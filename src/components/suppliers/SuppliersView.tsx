"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { FiEdit2, FiFileText, FiPlus, FiPower } from "react-icons/fi";
import SupplierLedgerModal from "./SupplierLedgerModal";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import SearchInput from "@/components/shared/search-input/SearchInput";
import FilterSelect from "@/components/shared/filter-select/FilterSelect";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import AppForm from "@/components/shared/app-form/AppForm";
import AppInput from "@/components/shared/app-input/AppInput";
import AppTextarea from "@/components/shared/app-textarea/AppTextarea";
import { useT } from "@/i18n/LocaleProvider";
import $SCHEMAS_REPOSITORY from "@/schemas/schemas.repo";
import {
  createSupplierAction,
  getSuppliersAction,
  updateSupplierAction,
} from "@/services/actions/suppliers.action";
import { notify } from "@/services/utils/helpers/alerts";
import type { Paginated } from "@/services/types/api_interface";
import type { Supplier } from "@/services/types/supplier_interface";

const COMPONENTS = { input: AppInput, textarea: AppTextarea };

export default function SuppliersView({
  initial,
}: {
  initial: Paginated<Supplier>;
}) {
  const { t } = useT();
  const [data, setData] = useState(initial);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [pending, startTransition] = useTransition();
  const first = useRef(true);
  const [modal, setModal] = useState<"create" | Supplier | null>(null);
  const [ledgerTarget, setLedgerTarget] = useState<Supplier | null>(null);

  const schema = useMemo(
    () => $SCHEMAS_REPOSITORY.Pharmacy.supplierSchema(t),
    [t],
  );

  const refresh = (nextPage = page) => {
    startTransition(async () => {
      const res = await getSuppliersAction({
        page: nextPage,
        limit: 25,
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

  const onSubmit = async (values: any) => {
    const payload = {
      name: values.name.trim(),
      phone: values.phone?.trim() || undefined,
      email: values.email?.trim() || undefined,
      address: values.address?.trim() || undefined,
      notes: values.notes?.trim() || undefined,
    };
    if (modal === "create") {
      const res = await createSupplierAction(payload);
      if (!res.ok) {
        notify.apiError(res.error);
        return false;
      }
      notify.success(t("app.createdSuccess"));
    } else if (modal) {
      const res = await updateSupplierAction(modal._id, payload);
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

  const onToggleStatus = (s: Supplier) => {
    const next = s.status === "active" ? "inactive" : "active";
    startTransition(async () => {
      const res = await updateSupplierAction(s._id, { status: next });
      if (!res.ok) return notify.apiError(res.error);
      notify.success(t("app.updatedSuccess"));
      refresh();
    });
  };

  const columns: Column<Supplier>[] = [
    {
      key: "name",
      header: t("supplier.name"),
      cell: (s) => <span className="font-semibold">{s.name}</span>,
    },
    {
      key: "phone",
      header: t("supplier.phone"),
      cell: (s) => <span className="num text-xs">{s.phone || "—"}</span>,
    },
    {
      key: "email",
      header: t("supplier.email"),
      cell: (s) => (
        <span dir="ltr" className="text-xs">
          {s.email || "—"}
        </span>
      ),
    },
    {
      key: "address",
      header: t("supplier.address"),
      cell: (s) => (
        <span className="text-xs text-muted-foreground">
          {s.address || "—"}
        </span>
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
          <AppButton
            size="sm"
            variant="outline"
            onClick={() => setLedgerTarget(s)}
          >
            <FiFileText className="size-3.5 text-main-color" />
            {t("supplierLedger.openLedger")}
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={() => setModal(s)}>
            <FiEdit2 className="size-3.5" />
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
      <DataTable
        columns={columns}
        rows={data.data}
        rowKey={(r) => r._id}
        loading={pending}
        storageKey="owner-suppliers"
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
            <AppButton onClick={() => setModal("create")}>
              <FiPlus className="size-4" />
              {t("supplier.newSupplier")}
            </AppButton>
          </div>
        }
      />

      <TablePagination meta={data.meta} onPage={setPage} />

      <Modal
        open={!!modal}
        onClose={() => setModal(null)}
        title={
          modal === "create"
            ? t("supplier.newSupplier")
            : t("supplier.editSupplier")
        }
      >
        {modal && (
          <AppForm
            key={modal === "create" ? "create-sup" : modal._id}
            schema={schema}
            draft={{
              formType: "supplier",
              draftId: modal === "create" ? "new" : `edit_${modal._id}`,
            }}
            defaultValues={
              modal === "create"
                ? { name: "", phone: "", email: "", address: "", notes: "" }
                : {
                    name: modal.name,
                    phone: modal.phone ?? "",
                    email: modal.email ?? "",
                    address: modal.address ?? "",
                    notes: modal.notes ?? "",
                  }
            }
            components={COMPONENTS}
            buttonText={t("app.save")}
            onSubmit={onSubmit}
            layoutClassName="space-y-3"
            fields={[
              { name: "name", type: "input", label: t("supplier.name") },
              {
                name: "phone",
                type: "input",
                label: t("supplier.phone"),
                props: { dir: "ltr" },
              },
              {
                name: "email",
                type: "input",
                label: t("supplier.email"),
                props: { type: "email", dir: "ltr" },
              },
              { name: "address", type: "input", label: t("supplier.address") },
              { name: "notes", type: "textarea", label: t("supplier.notes") },
            ]}
          />
        )}
      </Modal>

      <SupplierLedgerModal
        supplier={ledgerTarget}
        onClose={() => setLedgerTarget(null)}
      />
    </div>
  );
}
