"use client";

import { useState, useTransition } from "react";
import { FiEdit2, FiPlus, FiPower } from "react-icons/fi";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import SearchInput from "@/components/shared/search-input/SearchInput";
import FilterSelect from "@/components/shared/filter-select/FilterSelect";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import { useT } from "@/i18n/LocaleProvider";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import { invalidateAfterMutation } from "@/lib/cacheInvalidation";
import {
  createDeliveryPersonAction,
  listDeliveryPersonnelAction,
  toggleDeliveryPersonStatusAction,
  updateDeliveryPersonAction,
} from "@/services/actions/delivery.action";
import { notify } from "@/services/utils/helpers/alerts";
import { safeAction } from "@/services/utils/safeAction";
import type { Paginated } from "@/services/types/api_interface";
import type { BranchSummary } from "@/services/types/auth_interface";
import type { DeliveryPerson } from "@/services/types/delivery_interface";
import type { DeliveryPersonType } from "@/services/types/enums";
import type { StaffMember } from "@/services/types/staff_interface";

const EMPTY_FORM = {
  type: "external_individual" as DeliveryPersonType,
  employeeId: "",
  fullName: "",
  phone: "",
  secondaryPhone: "",
  vehicleType: "",
  plateNumber: "",
  companyName: "",
  companyContactName: "",
  companyContactPhone: "",
  nationalId: "",
  branchIds: [] as string[],
  notes: "",
};

export default function DeliveryPersonnelView({
  initial,
  staffList,
  branches,
}: {
  initial: Paginated<DeliveryPerson>;
  staffList: StaffMember[];
  branches: BranchSummary[];
}) {
  const { t } = useT();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DeliveryPerson | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, startSave] = useTransition();

  const matchesInitial = page === 1 && !search && !typeFilter;
  const query = useCachedQuery<Paginated<DeliveryPerson>>({
    domain: "delivery:personnel",
    params: { page, search: search || undefined, type: typeFilter || undefined },
    tags: ["delivery-personnel"],
    staleTimeMs: 60_000,
    initialData: matchesInitial ? initial : undefined,
    initialParamsMatch: matchesInitial,
    fetcher: async () => {
      const res = await listDeliveryPersonnelAction({
        page,
        limit: 25,
        search: search || undefined,
        type: typeFilter || undefined,
      });
      if (!res.ok) return res;
      return { ok: true, data: res.data.data };
    },
  });

  const data = query.data ?? initial;

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (row: DeliveryPerson) => {
    setEditing(row);
    setForm({
      type: row.type,
      employeeId: row.employeeId ?? "",
      fullName: row.fullName,
      phone: row.phone,
      secondaryPhone: row.secondaryPhone ?? "",
      vehicleType: row.vehicleType ?? "",
      plateNumber: row.plateNumber ?? "",
      companyName: row.companyName ?? "",
      companyContactName: row.companyContactName ?? "",
      companyContactPhone: row.companyContactPhone ?? "",
      nationalId: "",
      branchIds: row.branchIds ?? [],
      notes: row.notes ?? "",
    });
    setModalOpen(true);
  };

  const handleSelectEmployee = (employeeId: string) => {
    const emp = staffList.find((s) => s._id === employeeId);
    setForm((prev) => ({
      ...prev,
      employeeId,
      fullName: emp?.fullName || prev.fullName,
      phone: emp?.phone || prev.phone,
    }));
  };

  const handleToggleBranch = (branchId: string) => {
    setForm((prev) => ({
      ...prev,
      branchIds: prev.branchIds.includes(branchId)
        ? prev.branchIds.filter((id) => id !== branchId)
        : [...prev.branchIds, branchId],
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startSave(async () => {
      const payload = {
        type: form.type,
        employeeId:
          form.type === "internal_employee" && form.employeeId
            ? form.employeeId
            : undefined,
        fullName: form.fullName.trim() || undefined,
        phone: form.phone.trim() || undefined,
        secondaryPhone: form.secondaryPhone.trim() || undefined,
        vehicleType: form.vehicleType.trim() || undefined,
        plateNumber: form.plateNumber.trim() || undefined,
        companyName:
          form.type === "external_company"
            ? form.companyName.trim() || undefined
            : undefined,
        companyContactName:
          form.type === "external_company"
            ? form.companyContactName.trim() || undefined
            : undefined,
        companyContactPhone:
          form.type === "external_company"
            ? form.companyContactPhone.trim() || undefined
            : undefined,
        nationalId: form.nationalId.trim() || undefined,
        branchIds: form.branchIds,
        notes: form.notes.trim() || undefined,
      };

      const res = await safeAction(() =>
        editing
          ? updateDeliveryPersonAction(editing._id, payload)
          : createDeliveryPersonAction(payload),
      );
      if (!res.ok) return notify.apiError(res.error);
      invalidateAfterMutation("delivery_personnel_mutated");
      query.refetch();
      notify.success(t("common.saved"));
      setModalOpen(false);
    });
  };

  const handleToggleActive = (row: DeliveryPerson) => {
    startSave(async () => {
      const res = await safeAction(() =>
        toggleDeliveryPersonStatusAction(row._id, !row.isActive),
      );
      if (!res.ok) return notify.apiError(res.error);
      invalidateAfterMutation("delivery_personnel_mutated");
      query.refetch();
      notify.success(t("common.saved"));
    });
  };

  const columns: Column<DeliveryPerson>[] = [
    {
      key: "fullName",
      header: t("common.name"),
      cell: (r) => (
        <div>
          <p className="font-semibold text-foreground">{r.fullName}</p>
          {r.companyName && (
            <p className="text-xs text-muted-foreground">{r.companyName}</p>
          )}
        </div>
      ),
    },
    {
      key: "type",
      header: t("delivery.personType"),
      cell: (r) => <StatusBadge value={r.type} />,
    },
    {
      key: "phone",
      header: t("common.phone"),
      cell: (r) => (
        <div className="text-sm">
          <p dir="ltr" className="inline-block font-mono">
            {r.phone}
          </p>
          {r.nationalIdMasked && (
            <p className="text-xs text-muted-foreground">
              {t("delivery.nationalId")}: {r.nationalIdMasked}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "vehicle",
      header: t("delivery.vehicle"),
      cell: (r) =>
        r.vehicleType || r.plateNumber ? (
          <span className="text-sm text-foreground">
            {[r.vehicleType, r.plateNumber].filter(Boolean).join(" • ")}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: "branches",
      header: t("common.branch"),
      cell: (r) =>
        r.branches && r.branches.length > 0 ? (
          <span className="text-xs text-foreground">
            {r.branches.map((b) => b.name).join(", ")}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">
            {t("common.all")}
          </span>
        ),
    },
    {
      key: "status",
      header: t("common.status"),
      cell: (r) => (
        <StatusBadge value={r.isActive ? "active" : "inactive"} />
      ),
    },
    {
      key: "actions",
      header: t("common.actions"),
      cell: (r) => (
        <div className="flex items-center gap-1.5">
          <AppButton
            size="sm"
            variant="ghost"
            onClick={() => openEdit(r)}
            aria-label={t("common.edit")}
          >
            <FiEdit2 className="size-4" />
          </AppButton>
          <AppButton
            size="sm"
            variant="ghost"
            onClick={() => handleToggleActive(r)}
            disabled={saving}
            aria-label={r.isActive ? t("common.deactivate") : t("common.activate")}
          >
            <FiPower className="size-4" />
          </AppButton>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder={t("delivery.searchPersonnel")}
          />
          <FilterSelect
            value={typeFilter}
            onChange={(v) => {
              setTypeFilter(v);
              setPage(1);
            }}
            allLabel={t("delivery.allTypes")}
            options={[
              { value: "internal_employee", label: t("status.internal_employee") },
              {
                value: "external_individual",
                label: t("status.external_individual"),
              },
              { value: "external_company", label: t("status.external_company") },
            ]}
          />
        </div>
        <AppButton onClick={openCreate}>
          <FiPlus className="size-4" />
          {t("delivery.addPerson")}
        </AppButton>
      </div>

      <DataTable
        columns={columns}
        rows={data.data}
        rowKey={(r) => r._id}
        loading={query.isLoading}
      />

      <TablePagination
        meta={data.meta}
        onPage={(p) => setPage(p)}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editing ? t("delivery.editPerson") : t("delivery.addPerson")
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("delivery.personType")} *
            </label>
            <select
              value={form.type}
              disabled={Boolean(editing)}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  type: e.target.value as DeliveryPersonType,
                }))
              }
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
            >
              <option value="internal_employee">
                {t("status.internal_employee")}
              </option>
              <option value="external_individual">
                {t("status.external_individual")}
              </option>
              <option value="external_company">
                {t("status.external_company")}
              </option>
            </select>
          </div>

          {form.type === "internal_employee" && !editing && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("delivery.selectEmployee")} *
              </label>
              <select
                value={form.employeeId}
                onChange={(e) => handleSelectEmployee(e.target.value)}
                required
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
              >
                <option value="">{t("common.select")}</option>
                {staffList.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.fullName} {s.phone ? `(${s.phone})` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          {form.type === "external_company" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                  {t("delivery.companyName")} *
                </label>
                <input
                  value={form.companyName}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, companyName: e.target.value }))
                  }
                  required
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                  {t("delivery.companyContactName")}
                </label>
                <input
                  value={form.companyContactName}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      companyContactName: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                  {t("delivery.companyContactPhone")}
                </label>
                <input
                  value={form.companyContactPhone}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      companyContactPhone: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("common.name")} *
              </label>
              <input
                value={form.fullName}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, fullName: e.target.value }))
                }
                required
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("common.phone")} *
              </label>
              <input
                value={form.phone}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, phone: e.target.value }))
                }
                required
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("delivery.vehicleType")}
              </label>
              <input
                value={form.vehicleType}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, vehicleType: e.target.value }))
                }
                placeholder={t("delivery.vehiclePlaceholder")}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("delivery.plateNumber")}
              </label>
              <input
                value={form.plateNumber}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, plateNumber: e.target.value }))
                }
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("delivery.nationalId")} ({t("common.optional")})
              </label>
              <input
                value={form.nationalId}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, nationalId: e.target.value }))
                }
                placeholder={
                  editing?.nationalIdMasked
                    ? `${editing.nationalIdMasked} (${t("delivery.leaveBlankToKeep")})`
                    : ""
                }
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>
          </div>

          {branches.length > 0 && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                {t("delivery.assignedBranches")}
              </label>
              <div className="flex flex-wrap gap-2">
                {branches.map((b) => {
                  const checked = form.branchIds.includes(b._id);
                  return (
                    <button
                      type="button"
                      key={b._id}
                      onClick={() => handleToggleBranch(b._id)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        checked
                          ? "border-main-color bg-main-color/15 text-main-color"
                          : "border-border bg-background text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {b.name}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {t("delivery.assignedBranchesHint")}
              </p>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("common.notes")}
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, notes: e.target.value }))
              }
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <AppButton
              type="button"
              variant="ghost"
              onClick={() => setModalOpen(false)}
            >
              {t("common.cancel")}
            </AppButton>
            <AppButton type="submit" loading={saving}>
              {t("common.save")}
            </AppButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
