"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  FiEdit2,
  FiExternalLink,
  FiPlus,
  FiXCircle,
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
import AppDateInput from "@/components/shared/app-date-input/AppDateInput";
import AppCheckbox from "@/components/shared/app-checkbox/AppCheckbox";
import { useT } from "@/i18n/LocaleProvider";
import { invalidateAfterMutation } from "@/lib/cacheInvalidation";
import { formatDate, todayISO } from "@/lib/format";
import { minorToInput, parseMinor } from "@/lib/money";
import { useAppSelector } from "@/redux/store/hooks";
import $SCHEMAS_REPOSITORY from "@/schemas/schemas.repo";
import {
  createExpenseAction,
  createExpenseCategoryAction,
  getExpenseCategoriesAction,
  getExpensesAction,
  updateExpenseAction,
  updateExpenseCategoryAction,
  voidExpenseAction,
} from "@/services/actions/expenses.action";
import { notify } from "@/services/utils/helpers/alerts";
import type {
  Expense,
  ExpenseCategory,
  ExpensesPage,
} from "@/services/types/expense_interface";

const COMPONENTS = {
  input: AppInput,
  money: AppMoneyInput,
  select: AppSelectOptions,
  date: AppDateInput,
  checkbox: AppCheckbox,
};

export default function ExpensesView({
  initialExpenses,
  initialCategories,
  isOwner,
}: {
  initialExpenses: ExpensesPage | null;
  initialCategories: ExpenseCategory[];
  isOwner: boolean;
}) {
  const { t, locale } = useT();
  const branches = useAppSelector((s) => s.user.branches);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);

  const [tab, setTab] = useState<"list" | "categories">("list");
  const [expenses, setExpenses] = useState(initialExpenses);
  const [categories, setCategories] = useState(initialCategories);
  const [page, setPage] = useState(1);
  const [pending, startTransition] = useTransition();
  const first = useRef(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [voidTarget, setVoidTarget] = useState<Expense | null>(null);
  const [catModal, setCatModal] = useState<"create" | ExpenseCategory | null>(
    null,
  );

  const createSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Pharmacy.expenseSchema(t),
    [t],
  );
  const editSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Pharmacy.editExpenseSchema(t),
    [t],
  );
  const catSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Pharmacy.expenseCategorySchema(t),
    [t],
  );

  const refreshExpenses = (nextPage = page) => {
    if (!isOwner) return;
    startTransition(async () => {
      const res = await getExpensesAction({
        page: nextPage,
        limit: 25,
        branchId: selectedBranchId || undefined,
      });
      if (res.ok) setExpenses(res.data.data);
      else notify.apiError(res.error);
    });
  };

  const refreshCategories = () => {
    startTransition(async () => {
      const res = await getExpenseCategoriesAction();
      if (res.ok) setCategories(res.data.data);
    });
  };

  useEffect(() => {
    if (!isOwner) return;
    if (first.current) {
      first.current = false;
      return;
    }
    refreshExpenses(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, selectedBranchId, isOwner]);

  const isOtherCategory = (catId: string) => {
    const cat = categories.find((c) => c._id === catId);
    if (!cat) return false;
    if (cat.code?.toLowerCase() === "other") return true;
    const en = cat.name.trim().toLowerCase();
    const ar = (cat.nameAr ?? "").trim();
    return en === "other" || ar === "أخرى" || ar === "اخري";
  };

  const [selectedCreateCatId, setSelectedCreateCatId] = useState("");
  const [otherDescInput, setOtherDescInput] = useState("");
  const [editCatId, setEditCatId] = useState("");
  const [editOtherDescInput, setEditOtherDescInput] = useState("");

  const onCreateExpense = async (values: any) => {
    const isOther = isOtherCategory(values.categoryId);
    const trimmedOther = otherDescInput.trim();
    if (isOther && trimmedOther.length < 3) {
      notify.error(t("expense.otherDescriptionRequired"));
      return;
    }
    const amountMinor = parseMinor(values.amountMajor) ?? 0;
    const paidFromDrawer = isOwner ? Boolean(values.paidFromDrawer) : true;
    const desc = String(values.description ?? "").trim();
    let payload: any;
    if (receiptFile) {
      const fd = new FormData();
      fd.append("branchId", values.branchId);
      fd.append("categoryId", values.categoryId);
      fd.append("amountMinor", String(amountMinor));
      fd.append("expenseDate", values.expenseDate);
      fd.append("paidFromDrawer", String(paidFromDrawer));
      fd.append("paymentMethod", "cash");
      fd.append("description", desc);
      if (isOther) fd.append("otherDescription", trimmedOther);
      fd.append("receipt", receiptFile);
      payload = fd;
    } else {
      payload = {
        branchId: values.branchId,
        categoryId: values.categoryId,
        amountMinor,
        expenseDate: values.expenseDate,
        paidFromDrawer,
        paymentMethod: "cash" as const,
        description: desc,
        ...(isOther ? { otherDescription: trimmedOther } : {}),
      };
    }
    const res = await createExpenseAction(payload);
    if (!res.ok) {
      notify.apiError(res.error);
      return false;
    }
    notify.success(t("app.createdSuccess"));
    invalidateAfterMutation("expense_mutated");
    setCreateOpen(false);
    setSelectedCreateCatId("");
    setOtherDescInput("");
    setReceiptFile(null);
    refreshExpenses(1);
    return true;
  };

  const onEditExpense = async (values: any) => {
    if (!editing) return false;
    const isOther = isOtherCategory(values.categoryId);
    const trimmedOther = editOtherDescInput.trim();
    if (isOther && trimmedOther.length < 3) {
      notify.error(t("expense.otherDescriptionRequired"));
      return false;
    }
    const res = await updateExpenseAction(editing._id, {
      categoryId: values.categoryId,
      amountMinor: parseMinor(values.amountMajor) ?? editing.amountMinor,
      expenseDate: values.expenseDate,
      description: String(values.description ?? "").trim(),
      otherDescription: isOther ? trimmedOther : "",
    });
    if (!res.ok) {
      notify.apiError(res.error);
      return false;
    }
    notify.success(t("app.updatedSuccess"));
    invalidateAfterMutation("expense_mutated");
    setEditing(null);
    setEditCatId("");
    setEditOtherDescInput("");
    refreshExpenses();
    return true;
  };

  const onVoidConfirm = async (reason: string) => {
    if (!voidTarget) return;
    const res = await voidExpenseAction(voidTarget._id, reason);
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("app.updatedSuccess"));
    invalidateAfterMutation("expense_mutated");
    setVoidTarget(null);
    refreshExpenses();
  };

  const onSubmitCategory = async (values: { name: string; nameAr?: string }) => {
    const payload = {
      name: values.name.trim(),
      nameAr: values.nameAr?.trim() || undefined,
    };
    if (catModal === "create") {
      const res = await createExpenseCategoryAction(payload);
      if (!res.ok) return notify.apiError(res.error);
      notify.success(t("app.createdSuccess"));
    } else if (catModal) {
      const res = await updateExpenseCategoryAction(catModal._id, payload);
      if (!res.ok) return notify.apiError(res.error);
      notify.success(t("app.updatedSuccess"));
    }
    setCatModal(null);
    refreshCategories();
  };

  const branchOptions = branches.map((b) => ({ value: b._id, label: b.name }));
  const catOptions = [
    { value: "", label: t("expense.category") },
    ...categories
      .filter((c) => c.status === "active")
      .map((c) => ({
        value: c._id,
        label: locale === "ar" ? c.nameAr || c.name : c.name,
      })),
  ];

  // Staff with canRecordDrawerExpenses gets a clean focused drawer-expense form
  if (!isOwner) {
    return (
      <div className="p-4 lg:p-6">
        <div className="max-w-xl space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="rounded-xl bg-sky-500/15 px-3.5 py-2.5 text-xs font-semibold text-sky-800 dark:text-sky-300">
            {t("expense.drawerOnlyNote")}
          </div>
          <AppForm
            schema={createSchema}
            defaultValues={{
              branchId: selectedBranchId || branches[0]?._id || "",
              categoryId: "",
              amountMajor: "",
              expenseDate: todayISO(),
              description: "",
              paidFromDrawer: true,
            }}
            components={COMPONENTS}
            buttonText={t("app.save")}
            onSubmit={onCreateExpense}
            layoutClassName="space-y-3"
            fields={[
              {
                name: "branchId",
                type: "select",
                label: t("purchase.branch"),
                props: { options: branchOptions },
              },
              {
                name: "categoryId",
                type: "select",
                label: t("expense.category"),
                props: {
                  options: catOptions,
                  onValueSelect: (val: string) => {
                    setSelectedCreateCatId(val);
                    if (!isOtherCategory(val)) setOtherDescInput("");
                  },
                },
              },
              { name: "amountMajor", type: "money", label: t("expense.amount") },
              { name: "expenseDate", type: "date", label: t("app.date") },
              {
                name: "description",
                type: "input",
                label: `${t("expense.description")} (${t("app.optional")})`,
              },
            ]}
          >
            {isOtherCategory(selectedCreateCatId) && (
              <div className="space-y-1 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
                <label className="block text-xs font-bold text-foreground">
                  {t("expense.otherDescriptionLabel")} *
                </label>
                <input
                  type="text"
                  required
                  value={otherDescInput}
                  onChange={(e) => setOtherDescInput(e.target.value)}
                  placeholder={t("expense.otherDescriptionPlaceholder")}
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-ring"
                />
              </div>
            )}
            <div className="space-y-1">
              <label className="block text-xs font-semibold">
                {t("expense.receipt")}
              </label>
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                className="block w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
              />
            </div>
          </AppForm>
        </div>
      </div>
    );
  }

  const expenseColumns: Column<Expense>[] = [
    {
      key: "date",
      header: t("app.date"),
      cell: (e) => (
        <span className="text-xs">{formatDate(e.expenseDate, locale)}</span>
      ),
    },
    {
      key: "branch",
      header: t("purchase.branch"),
      cell: (e) => e.branchId?.name || "—",
    },
    {
      key: "category",
      header: t("expense.category"),
      cell: (e) => (
        <StatusBadge
          value="manual"
          label={
            locale === "ar"
              ? e.categoryId?.nameAr || e.categoryId?.name || "—"
              : e.categoryId?.name || "—"
          }
        />
      ),
    },
    {
      key: "description",
      header: t("expense.description"),
      cell: (e) => (
        <div className="space-y-0.5 text-xs">
          {e.otherDescription && (
            <div className="font-semibold text-foreground">
              {e.otherDescription}
            </div>
          )}
          {e.description && e.description !== e.otherDescription && (
            <div className="text-muted-foreground">{e.description}</div>
          )}
        </div>
      ),
    },
    {
      key: "amount",
      header: t("expense.amount"),
      cell: (e) => <Money minor={e.amountMinor} tone="debt" />,
    },
    {
      key: "drawer",
      header: t("expense.fromDrawerCol"),
      cell: (e) => (
        <StatusBadge
          value={e.paidFromDrawer ? "info" : "manual"}
          label={e.paidFromDrawer ? t("app.yes") : t("app.no")}
        />
      ),
    },
    {
      key: "actions",
      header: t("app.actions"),
      align: "end",
      cell: (e) => {
        const fid =
          typeof e.receiptFileId === "object" && e.receiptFileId
            ? e.receiptFileId._id
            : typeof e.receiptFileId === "string"
              ? e.receiptFileId
              : null;
        return (
          <div className="flex justify-end gap-1.5">
            {fid && (
              <a
                href={`/api/files/${fid}`}
                target="_blank"
                rel="noreferrer"
                title={t("expense.viewReceipt")}
                className="inline-flex size-8 items-center justify-center rounded-lg border border-border text-main-color hover:bg-muted"
              >
                <FiExternalLink className="size-3.5" />
              </a>
            )}
            <AppButton
              size="sm"
              variant="outline"
              onClick={() => {
                setEditing(e);
                setEditCatId(e.categoryId?._id ?? "");
                setEditOtherDescInput(e.otherDescription ?? "");
              }}
            >
              <FiEdit2 className="size-3.5" />
            </AppButton>
            <AppButton
              size="sm"
              variant="destructive"
              onClick={() => setVoidTarget(e)}
            >
              <FiXCircle className="size-3.5" />
            </AppButton>
          </div>
        );
      },
    },
  ];

  const catColumns: Column<ExpenseCategory>[] = [
    {
      key: "name",
      header: t("expense.categoryNameEn"),
      cell: (c) => <span className="font-semibold">{c.name}</span>,
    },
    {
      key: "nameAr",
      header: t("expense.categoryNameAr"),
      cell: (c) => c.nameAr || "—",
    },
    {
      key: "status",
      header: t("app.status"),
      cell: (c) => <StatusBadge value={c.status} />,
    },
    {
      key: "actions",
      header: t("app.actions"),
      align: "end",
      cell: (c) => (
        <AppButton size="sm" variant="outline" onClick={() => setCatModal(c)}>
          <FiEdit2 className="size-3.5" />
        </AppButton>
      ),
    },
  ];

  return (
    <div className="space-y-4 p-4 lg:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs
          value={tab}
          onChange={setTab}
          options={[
            { value: "list", label: t("expense.listTab") },
            { value: "categories", label: t("expense.categoriesTab") },
          ]}
        />
        {tab === "list" ? (
          <AppButton onClick={() => setCreateOpen(true)}>
            <FiPlus className="size-4" />
            {t("expense.newExpense")}
          </AppButton>
        ) : (
          <AppButton onClick={() => setCatModal("create")}>
            <FiPlus className="size-4" />
            {t("expense.newCategory")}
          </AppButton>
        )}
      </div>

      {tab === "list" ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl border border-border bg-card px-5 py-3 shadow-sm">
            <span className="text-sm font-bold">
              {t("dashboard.totalExpenses")}
            </span>
            <Money
              minor={expenses?.totalExpensesMinor ?? 0}
              tone="debt"
              className="text-lg"
            />
          </div>
          <DataTable
            columns={expenseColumns}
            rows={expenses?.data ?? []}
            rowKey={(r) => r._id}
            loading={pending}
            storageKey="owner-expenses"
          />
          {expenses && (
            <TablePagination meta={expenses.meta} onPage={setPage} />
          )}
        </div>
      ) : (
        <DataTable
          columns={catColumns}
          rows={categories}
          rowKey={(r) => r._id}
          loading={pending}
        />
      )}

      {/* Create Expense Modal */}
      <Modal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setSelectedCreateCatId("");
          setOtherDescInput("");
          setReceiptFile(null);
        }}
        title={t("expense.newExpense")}
      >
        <AppForm
          schema={createSchema}
          draft={{
            formType: "expense",
            draftId: "new",
            branchId: selectedBranchId || branches[0]?._id || null,
          }}
          defaultValues={{
            branchId: selectedBranchId || branches[0]?._id || "",
            categoryId: "",
            amountMajor: "",
            expenseDate: todayISO(),
            description: "",
            paidFromDrawer: false,
          }}
          components={COMPONENTS}
          buttonText={t("app.save")}
          onSubmit={onCreateExpense}
          layoutClassName="space-y-3"
          fields={[
            {
              name: "branchId",
              type: "select",
              label: t("purchase.branch"),
              props: { options: branchOptions },
            },
            {
              name: "categoryId",
              type: "select",
              label: t("expense.category"),
              props: {
                options: catOptions,
                onValueSelect: (val: string) => {
                  setSelectedCreateCatId(val);
                  if (!isOtherCategory(val)) setOtherDescInput("");
                },
              },
            },
            { name: "amountMajor", type: "money", label: t("expense.amount") },
            { name: "expenseDate", type: "date", label: t("app.date") },
            {
              name: "description",
              type: "input",
              label: `${t("expense.description")} (${t("app.optional")})`,
            },
            {
              name: "paidFromDrawer",
              type: "checkbox",
              props: { label: t("expense.paidFromDrawer") },
            },
          ]}
        >
          {isOtherCategory(selectedCreateCatId) && (
            <div className="space-y-1 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
              <label className="block text-xs font-bold text-foreground">
                {t("expense.otherDescriptionLabel")} *
              </label>
              <input
                type="text"
                required
                value={otherDescInput}
                onChange={(e) => setOtherDescInput(e.target.value)}
                placeholder={t("expense.otherDescriptionPlaceholder")}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-ring"
              />
            </div>
          )}
          <div className="space-y-1">
            <label className="block text-xs font-semibold">
              {t("expense.receipt")}
            </label>
            <input
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
              className="block w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
            />
          </div>
        </AppForm>
      </Modal>

      {/* Edit Expense Modal */}
      <Modal
        open={!!editing}
        onClose={() => {
          setEditing(null);
          setEditCatId("");
          setEditOtherDescInput("");
        }}
        title={t("expense.editExpense")}
      >
        {editing && (
          <AppForm
            key={editing._id}
            schema={editSchema}
            draft={{
              formType: "expense",
              draftId: `edit_${editing._id}`,
              branchId: selectedBranchId || null,
            }}
            defaultValues={{
              categoryId: editing.categoryId?._id ?? "",
              amountMajor: minorToInput(editing.amountMinor),
              expenseDate: editing.expenseDate.slice(0, 10),
              description: editing.description,
            }}
            components={COMPONENTS}
            buttonText={t("app.save")}
            onSubmit={onEditExpense}
            layoutClassName="space-y-3"
            fields={[
              {
                name: "categoryId",
                type: "select",
                label: t("expense.category"),
                props: {
                  options: catOptions,
                  onValueSelect: (val: string) => {
                    setEditCatId(val);
                    if (!isOtherCategory(val)) setEditOtherDescInput("");
                  },
                },
              },
              { name: "amountMajor", type: "money", label: t("expense.amount") },
              { name: "expenseDate", type: "date", label: t("app.date") },
              {
                name: "description",
                type: "input",
                label: `${t("expense.description")} (${t("app.optional")})`,
              },
            ]}
          >
            {isOtherCategory(editCatId) && (
              <div className="space-y-1 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
                <label className="block text-xs font-bold text-foreground">
                  {t("expense.otherDescriptionLabel")} *
                </label>
                <input
                  type="text"
                  required
                  value={editOtherDescInput}
                  onChange={(e) => setEditOtherDescInput(e.target.value)}
                  placeholder={t("expense.otherDescriptionPlaceholder")}
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-ring"
                />
              </div>
            )}
          </AppForm>
        )}
      </Modal>

      {/* Category Modal */}
      <Modal
        open={!!catModal}
        onClose={() => setCatModal(null)}
        title={
          catModal === "create"
            ? t("expense.newCategory")
            : t("expense.editCategory")
        }
      >
        {catModal && (
          <AppForm
            key={catModal === "create" ? "create-cat" : catModal._id}
            schema={catSchema}
            defaultValues={
              catModal === "create"
                ? { name: "", nameAr: "" }
                : { name: catModal.name, nameAr: catModal.nameAr ?? "" }
            }
            components={COMPONENTS}
            buttonText={t("app.save")}
            onSubmit={onSubmitCategory}
            layoutClassName="space-y-3"
            fields={[
              {
                name: "name",
                type: "input",
                label: t("expense.categoryNameEn"),
              },
              {
                name: "nameAr",
                type: "input",
                label: t("expense.categoryNameAr"),
              },
            ]}
          />
        )}
      </Modal>

      <ReasonDialog
        open={!!voidTarget}
        onClose={() => setVoidTarget(null)}
        title={t("expense.void")}
        label={t("expense.voidReason")}
        confirmText={t("expense.void")}
        onConfirm={onVoidConfirm}
      />
    </div>
  );
}
