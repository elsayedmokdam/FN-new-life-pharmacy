"use client";

import { useRef, useState, useTransition } from "react";
import {
  FiBookOpen,
  FiDollarSign,
  FiEdit2,
  FiEye,
  FiPlus,
  FiSliders,
} from "react-icons/fi";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import SearchInput from "@/components/shared/search-input/SearchInput";
import FilterSelect from "@/components/shared/filter-select/FilterSelect";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import Money from "@/components/shared/money/Money";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import UnconfirmedTransactionAlert from "@/components/network/UnconfirmedTransactionAlert";
import DraftRecoveryBanner from "@/components/shared/draft/DraftRecoveryBanner";
import DraftStatusBadge from "@/components/shared/draft/DraftStatusBadge";
import { useT } from "@/i18n/LocaleProvider";
import { useAutoSaveDraft } from "@/hooks/useAutoSaveDraft";
import { useSingleFlight } from "@/hooks/useSingleFlight";
import { useTransactionGuard } from "@/hooks/useTransactionGuard";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import {
  usePreservedState,
  useScrollRestoration,
} from "@/hooks/usePreservedState";
import { invalidateAfterMutation } from "@/lib/cacheInvalidation";
import { formatDateTime } from "@/lib/format";
import { makeIdempotencyKey } from "@/lib/idempotency";
import { parseMinor } from "@/lib/money";
import { useAppSelector } from "@/redux/store/hooks";
import {
  adjustCustomerBalanceAction,
  createCustomerAction,
  getCustomerLedgerAction,
  getCustomerSalesAction,
  getCustomersAction,
  recordCustomerCollectionAction,
  updateCustomerAction,
} from "@/services/actions/customers.action";
import { notify } from "@/services/utils/helpers/alerts";
import { isConnectivityError } from "@/services/utils/httpError";
import { safeAction } from "@/services/utils/safeAction";
import type { Paginated } from "@/services/types/api_interface";
import type { CustomerType, PaymentMethod } from "@/services/types/enums";
import type {
  Customer,
  CustomerLedgerPayload,
  CustomerSalesHistory,
} from "@/services/types/customer_interface";

export default function CustomersView({
  initial,
}: {
  initial: Paginated<Customer>;
}) {
  const { t, locale } = useT();
  const profile = useAppSelector((s) => s.user.profile);
  const branches = useAppSelector((s) => s.user.branches);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);
  const isOwner = profile?.role === "owner";
  const canCollect =
    isOwner || profile?.permissions?.canRecordCustomerCollections !== false;

  useScrollRestoration("customers");

  const [page, setPage] = usePreservedState<number>("customers:page", 1);
  const [search, setSearch] = usePreservedState<string>("customers:search", "");
  const [balanceFilter, setBalanceFilter] = usePreservedState<
    "all" | "debt" | "credit"
  >("customers:balanceFilter", "all");
  const [customerTypeFilter, setCustomerTypeFilter] = usePreservedState<
    "" | CustomerType
  >("customers:typeFilter", "");
  const [mutationPending, startTransition] = useTransition();
  const singleFlight = useSingleFlight();
  const collectTxGuard = useTransactionGuard("customer_collection");
  const adjustTxGuard = useTransactionGuard("customer_adjustment");
  const collectKeyRef = useRef<string>(makeIdempotencyKey("col"));
  const adjustKeyRef = useRef<string>(makeIdempotencyKey("adj"));

  const [modal, setModal] = useState<"create" | Customer | null>(null);
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [customerType, setCustomerType] = useState<CustomerType>("individual");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [history, setHistory] = useState<CustomerSalesHistory | null>(null);

  const customerDraft = useAutoSaveDraft({
    formType: "customer",
    draftId:
      modal === "create"
        ? "new"
        : modal && typeof modal === "object"
          ? `edit_${modal._id}`
          : "none",
    data: { phone, name, customerType, address, notes },
    isDirty:
      Boolean(phone.trim()) ||
      Boolean(name.trim()) ||
      Boolean(address.trim()) ||
      Boolean(notes.trim()),
    enabled: Boolean(modal),
    onRestore: (saved) => {
      if (typeof saved.phone === "string") setPhone(saved.phone);
      if (typeof saved.name === "string") setName(saved.name);
      if (saved.customerType) setCustomerType(saved.customerType);
      if (typeof saved.address === "string") setAddress(saved.address);
      if (typeof saved.notes === "string") setNotes(saved.notes);
    },
  });

  // Ledger (Account Statement) modal
  const [ledger, setLedger] = useState<CustomerLedgerPayload | null>(null);

  // Debt Collection modal
  const [collectTarget, setCollectTarget] = useState<Customer | null>(null);
  const [collectBranchId, setCollectBranchId] = useState(
    selectedBranchId || branches[0]?._id || "",
  );
  const [collectAmountMajor, setCollectAmountMajor] = useState("");
  const [collectMethod, setCollectMethod] = useState<PaymentMethod>("cash");
  const [collectRef, setCollectRef] = useState("");
  const [collectNote, setCollectNote] = useState("");

  // Owner Manual Balance Adjustment modal
  const [adjustTarget, setAdjustTarget] = useState<Customer | null>(null);
  const [adjustDirection, setAdjustDirection] = useState<"credit" | "debit">(
    "credit",
  );
  const [adjustAmountMajor, setAdjustAmountMajor] = useState("");
  const [adjustReason, setAdjustReason] = useState("");

  const customersQuery = useCachedQuery<Paginated<Customer>>({
    domain: "customers:list",
    params: {
      page,
      limit: 25,
      search: search || undefined,
      balanceFilter: balanceFilter === "all" ? undefined : balanceFilter,
      customerType: customerTypeFilter || undefined,
    },
    tags: ["customers"],
    staleTimeMs: 60_000,
    gcTimeMs: 300_000,
    initialData: initial,
    initialParamsMatch:
      page === 1 &&
      !search &&
      balanceFilter === "all" &&
      !customerTypeFilter,
    fetcher: async () => {
      const res = await getCustomersAction({
        page,
        limit: 25,
        search: search || undefined,
        balanceFilter: balanceFilter === "all" ? undefined : balanceFilter,
        customerType: customerTypeFilter || undefined,
      });
      return res.ok ? { ok: true, data: res.data.data } : res;
    },
  });

  const data = customersQuery.data ?? initial;
  const pending =
    mutationPending || customersQuery.isLoading || customersQuery.isRefreshing;

  const refresh = (
    nextPage?: number,
    balanceChanged = false,
  ) => {
    invalidateAfterMutation(
      balanceChanged ? "customer_balance_changed" : "customer_mutated",
    );
    if (nextPage !== undefined && nextPage !== page) {
      setPage(nextPage);
    } else {
      void customersQuery.refetch({ force: true });
    }
  };

  const openCreate = () => {
    setPhone("");
    setName("");
    setCustomerType("individual");
    setAddress("");
    setNotes("");
    setModal("create");
  };

  const openEdit = (c: Customer) => {
    setPhone(c.phone);
    setName(c.name ?? "");
    setCustomerType(c.customerType ?? "individual");
    setAddress(c.address ?? "");
    setNotes(c.notes ?? "");
    setModal(c);
  };

  const openHistory = (c: Customer) => {
    startTransition(async () => {
      const res = await getCustomerSalesAction(c._id, { page: 1, limit: 25 });
      if (res.ok) setHistory(res.data.data);
      else notify.apiError(res.error);
    });
  };

  const openLedger = (c: Customer) => {
    startTransition(async () => {
      const res = await getCustomerLedgerAction(c._id, { page: 1, limit: 50 });
      if (res.ok) setLedger(res.data.data);
      else notify.apiError(res.error);
    });
  };

  const openCollect = (c: Customer) => {
    setCollectTarget(c);
    setCollectBranchId(selectedBranchId || branches[0]?._id || "");
    const owed = c.balanceMinor && c.balanceMinor < 0 ? -c.balanceMinor : 0;
    setCollectAmountMajor(owed > 0 ? (owed / 100).toFixed(2) : "");
    setCollectMethod("cash");
    setCollectRef("");
    setCollectNote("");
    collectKeyRef.current = makeIdempotencyKey("col");
    collectTxGuard.clearUnconfirmed();
  };

  const onSave = (e: React.FormEvent) => {
    e.preventDefault();
    void singleFlight.run("save-customer", () =>
      new Promise<void>((resolve) => {
        startTransition(async () => {
          try {
            const payload = {
              phone: phone.trim(),
              name: name.trim() || undefined,
              customerType,
              address: address.trim() || undefined,
              notes: notes.trim() || undefined,
            };
            const res =
              modal === "create"
                ? await createCustomerAction(payload)
                : modal
                  ? await updateCustomerAction(modal._id, payload)
                  : null;
            if (!res) return;
            if (!res.ok) return notify.apiError(res.error);
            customerDraft.clearDraftOnSuccess();
            notify.success(
              modal === "create"
                ? t("app.createdSuccess")
                : t("app.updatedSuccess"),
            );
            setModal(null);
            refresh();
          } finally {
            resolve();
          }
        });
      }),
    );
  };

  const onCollectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectTarget || collectTxGuard.isUnconfirmed) return;
    const amountMinor = parseMinor(collectAmountMajor) ?? 0;
    if (amountMinor <= 0) {
      notify.error(t("val.positiveMoney"));
      return;
    }
    if (!collectBranchId) {
      notify.error(t("val.selectBranch"));
      return;
    }
    void singleFlight.run(`collect:${collectTarget._id}`, () =>
      new Promise<void>((resolve) => {
        startTransition(async () => {
          try {
            const idempotencyKey = collectKeyRef.current;
            const res = await safeAction(() =>
              recordCustomerCollectionAction(collectTarget._id, {
                branchId: collectBranchId,
                amountMinor,
                paymentMethod: collectMethod,
                referenceNumber: collectRef.trim() || undefined,
                note: collectNote.trim() || undefined,
                idempotencyKey,
              }),
            );
            if (!res.ok) {
              if (isConnectivityError(res.error)) {
                collectTxGuard.markUnconfirmed(idempotencyKey);
                return;
              }
              return notify.apiError(res.error, { isCriticalMutation: true });
            }
            collectTxGuard.clearUnconfirmed();
            collectKeyRef.current = makeIdempotencyKey("col");
            notify.success(t("customer.collectionSuccess"));
            setCollectTarget(null);
            refresh(undefined, true);
            if (ledger && ledger.customer._id === collectTarget._id) {
              openLedger(collectTarget);
            }
          } finally {
            resolve();
          }
        });
      }),
    );
  };

  const onAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget || adjustTxGuard.isUnconfirmed) return;
    const absMinor = parseMinor(adjustAmountMajor) ?? 0;
    if (absMinor <= 0) {
      notify.error(t("val.positiveMoney"));
      return;
    }
    const deltaMinor = adjustDirection === "credit" ? absMinor : -absMinor;
    void singleFlight.run(`adjust:${adjustTarget._id}`, () =>
      new Promise<void>((resolve) => {
        startTransition(async () => {
          try {
            const idempotencyKey = adjustKeyRef.current;
            const res = await safeAction(() =>
              adjustCustomerBalanceAction(adjustTarget._id, {
                deltaMinor,
                reason: adjustReason.trim(),
                branchId: selectedBranchId || branches[0]?._id || undefined,
                idempotencyKey,
              }),
            );
            if (!res.ok) {
              if (isConnectivityError(res.error)) {
                adjustTxGuard.markUnconfirmed(idempotencyKey);
                return;
              }
              return notify.apiError(res.error, { isCriticalMutation: true });
            }
            adjustTxGuard.clearUnconfirmed();
            adjustKeyRef.current = makeIdempotencyKey("adj");
            notify.success(t("app.updatedSuccess"));
            setAdjustTarget(null);
            setAdjustAmountMajor("");
            setAdjustReason("");
            refresh(undefined, true);
          } finally {
            resolve();
          }
        });
      }),
    );
  };

  const columns: Column<Customer>[] = [
    {
      key: "code",
      header: t("customer.code"),
      cell: (c) =>
        c.customerCode ? (
          <span className="inline-flex rounded-lg border border-main-color/30 bg-main-color/10 px-2 py-0.5 font-mono text-xs font-bold text-foreground">
            #{c.customerCode}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: "phone",
      header: t("customer.phone"),
      cell: (c) => (
        <span className="font-mono font-semibold" dir="ltr">
          {c.phone}
        </span>
      ),
    },
    {
      key: "name",
      header: t("customer.name"),
      cell: (c) => c.name || "—",
    },
    {
      key: "customerType",
      header: t("customer.typeLabel"),
      cell: (c) => {
        const cType = c.customerType ?? "individual";
        return (
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
              cType === "institution"
                ? "border-sky-500/30 bg-sky-500/15 text-sky-800 dark:text-sky-300"
                : "border-border bg-muted/60 text-foreground"
            }`}
          >
            {t(`customer.type.${cType}`)}
          </span>
        );
      },
    },
    {
      key: "balance",
      header: t("customer.balance"),
      align: "end",
      cell: (c) => {
        const bal = c.balanceMinor ?? 0;
        return (
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${
              bal > 0
                ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                : bal < 0
                  ? "border-red-500/30 bg-red-500/15 text-red-700 dark:text-red-300"
                  : "border-border bg-muted text-muted-foreground"
            }`}
          >
            {bal > 0 ? "+" : ""}
            <Money minor={bal} />
          </span>
        );
      },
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
        <div className="flex justify-end gap-1">
          {canCollect && (
            <AppButton
              size="sm"
              variant="outline"
              title={t("customer.collectPayment")}
              onClick={() => openCollect(c)}
            >
              <FiDollarSign className="size-3.5 text-emerald-600" />
            </AppButton>
          )}
          <AppButton
            size="sm"
            variant="ghost"
            title={t("customer.ledgerTitle")}
            onClick={() => openLedger(c)}
          >
            <FiBookOpen className="size-3.5" />
          </AppButton>
          <AppButton
            size="sm"
            variant="ghost"
            title={t("customer.salesHistory")}
            onClick={() => openHistory(c)}
          >
            <FiEye className="size-3.5" />
          </AppButton>
          {isOwner && (
            <AppButton
              size="sm"
              variant="ghost"
              title={t("customer.adjustBalance")}
              onClick={() => {
                setAdjustTarget(c);
                setAdjustDirection("credit");
                setAdjustAmountMajor("");
                setAdjustReason("");
              }}
            >
              <FiSliders className="size-3.5" />
            </AppButton>
          )}
          <AppButton size="sm" variant="outline" onClick={() => openEdit(c)}>
            <FiEdit2 className="size-3.5" />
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
        storageKey="customers-list"
        toolbar={
          <div className="flex flex-1 flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput
                value={search}
                onChange={(v) => {
                  setPage(1);
                  setSearch(v);
                }}
                placeholder={t("customer.searchPlaceholder")}
              />
              <FilterSelect
                value={balanceFilter === "all" ? "" : balanceFilter}
                onChange={(v) => {
                  setPage(1);
                  setBalanceFilter((v || "all") as "all" | "debt" | "credit");
                }}
                allLabel={t("app.all")}
                options={[
                  { value: "debt", label: t("customer.filterDebt") },
                  { value: "credit", label: t("customer.filterCredit") },
                ]}
              />
              <FilterSelect
                value={customerTypeFilter}
                onChange={(v) => {
                  setPage(1);
                  setCustomerTypeFilter((v || "") as "" | CustomerType);
                }}
                allLabel={t("customer.typeAll")}
                options={[
                  { value: "individual", label: t("customer.type.individual") },
                  {
                    value: "institution",
                    label: t("customer.type.institution"),
                  },
                ]}
              />
            </div>
            <AppButton onClick={openCreate}>
              <FiPlus className="size-4" />
              {t("customer.newCustomer")}
            </AppButton>
          </div>
        }
      />

      <TablePagination meta={data.meta} onPage={setPage} />

      {/* Create / Edit Customer Modal */}
      <Modal
        open={!!modal}
        onClose={() => setModal(null)}
        title={
          modal === "create"
            ? t("customer.newCustomer")
            : t("customer.editCustomer")
        }
      >
        <form onSubmit={onSave} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <DraftRecoveryBanner draft={customerDraft} className="flex-1" />
            <DraftStatusBadge status={customerDraft.status} />
          </div>
          {modal !== "create" && modal?.customerCode && (
            <div className="rounded-xl bg-muted/40 px-3 py-2 text-xs">
              {t("customer.code")}:{" "}
              <strong className="font-mono">#{modal.customerCode}</strong>
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("customer.typeLabel")} *
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(["individual", "institution"] as CustomerType[]).map((ct) => (
                <button
                  key={ct}
                  type="button"
                  onClick={() => setCustomerType(ct)}
                  aria-pressed={customerType === ct}
                  className={`h-10 cursor-pointer rounded-xl border px-3 text-xs font-bold transition ${
                    customerType === ct
                      ? "border-main-color bg-main-color/15 text-main-color ring-1 ring-main-color/30"
                      : "border-input bg-background text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {t(`customer.type.${ct}`)}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("customer.phone")} *
            </label>
            <input
              required
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+201001234567"
              className="h-10 w-full rounded-xl border border-input bg-background px-3 font-mono text-sm outline-none focus:border-ring"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("customer.name")} ({t("app.optional")})
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-ring"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("customer.address")} ({t("app.optional")})
            </label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-ring"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("app.notes")} ({t("app.optional")})
            </label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-ring"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <AppButton
              type="button"
              variant="outline"
              onClick={() => setModal(null)}
            >
              {t("app.cancel")}
            </AppButton>
            <AppButton type="submit" loading={pending}>
              {t("app.save")}
            </AppButton>
          </div>
        </form>
      </Modal>

      {/* Customer Account Statement (Ledger) Modal */}
      <Modal
        open={!!ledger}
        onClose={() => setLedger(null)}
        title={`${t("customer.ledgerTitle")} — ${ledger?.customer.name || ledger?.customer.phone || ""}`}
        size="lg"
      >
        {ledger && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 p-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 font-bold">
                  {ledger.customer.customerCode && (
                    <span className="rounded bg-main-color/15 px-1.5 py-0.5 font-mono">
                      #{ledger.customer.customerCode}
                    </span>
                  )}
                  <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-semibold">
                    {t(
                      `customer.type.${ledger.customer.customerType ?? "individual"}`,
                    )}
                  </span>
                  <span dir="ltr" className="font-mono">
                    {ledger.customer.phone}
                  </span>
                </div>
                {ledger.customer.address && (
                  <div className="text-muted-foreground">
                    {ledger.customer.address}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <div className="text-end">
                  <div className="text-[11px] text-muted-foreground">
                    {t("customer.currentBalance")}
                  </div>
                  <div
                    className={`num text-base font-extrabold ${
                      (ledger.customer.balanceMinor ?? 0) > 0
                        ? "text-emerald-700 dark:text-emerald-300"
                        : (ledger.customer.balanceMinor ?? 0) < 0
                          ? "text-red-700 dark:text-red-300"
                          : "text-foreground"
                    }`}
                  >
                    {(ledger.customer.balanceMinor ?? 0) > 0 ? "+" : ""}
                    <Money minor={ledger.customer.balanceMinor ?? 0} />
                  </div>
                </div>
                {canCollect && (
                  <AppButton
                    size="sm"
                    onClick={() => openCollect(ledger.customer)}
                  >
                    <FiDollarSign className="size-3.5" />
                    {t("customer.collectPayment")}
                  </AppButton>
                )}
              </div>
            </div>

            {ledger.outstandingInvoices?.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
                <div className="font-bold text-amber-900 dark:text-amber-200">
                  {t("customer.outstandingInvoices")} (
                  {ledger.outstandingInvoices.length})
                </div>
                <div className="space-y-1">
                  {ledger.outstandingInvoices.map((inv) => (
                    <div
                      key={inv._id}
                      className="flex items-center justify-between text-[11px]"
                    >
                      <span className="font-mono font-semibold">
                        {inv.invoiceNumber} ·{" "}
                        {formatDateTime(inv.soldAt, locale)}
                      </span>
                      <span className="font-bold text-red-700 dark:text-red-300">
                        {t("pos.remainingToDebt")}:{" "}
                        <Money minor={inv.unpaidMinor} />
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {ledger.data.length === 0 ? (
              <p className="py-6 text-center text-muted-foreground">
                {t("app.noData")}
              </p>
            ) : (
              <div className="max-h-72 overflow-y-auto">
                <table className="w-full text-start">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="py-2 text-start">{t("app.date")}</th>
                      <th className="py-2 text-start">{t("customer.ledgerType")}</th>
                      <th className="py-2 text-start">{t("payment.methods")}</th>
                      <th className="py-2 text-end">{t("customer.delta")}</th>
                      <th className="py-2 text-end">{t("customer.balanceAfter")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {ledger.data.map((entry) => (
                      <tr key={entry._id}>
                        <td className="py-2">
                          {formatDateTime(entry.createdAt, locale)}
                        </td>
                        <td className="py-2">
                          <StatusBadge value={entry.type} />
                          {entry.note && (
                            <div className="mt-0.5 text-[10px] text-muted-foreground">
                              {entry.note}
                            </div>
                          )}
                        </td>
                        <td className="py-2">
                          {entry.paymentMethod ? (
                            <StatusBadge value={entry.paymentMethod} />
                          ) : (
                            "—"
                          )}
                        </td>
                        <td
                          className={`num py-2 text-end font-bold ${
                            entry.deltaMinor >= 0
                              ? "text-emerald-700 dark:text-emerald-300"
                              : "text-red-700 dark:text-red-300"
                          }`}
                        >
                          {entry.deltaMinor > 0 ? "+" : ""}
                          <Money minor={entry.deltaMinor} />
                        </td>
                        <td className="num py-2 text-end font-semibold">
                          <Money minor={entry.balanceAfterMinor} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Collect Debt / Top-Up Payment Modal */}
      <Modal
        open={!!collectTarget}
        onClose={() => setCollectTarget(null)}
        title={`${t("customer.collectPayment")} — ${collectTarget?.name || collectTarget?.phone || ""}`}
        size="sm"
      >
        {collectTarget && (
          <form onSubmit={onCollectSubmit} className="space-y-3">
            <div className="flex items-center justify-between rounded-xl bg-muted/40 px-3 py-2 text-xs">
              <span>{t("customer.currentBalance")}</span>
              <strong
                className={
                  (collectTarget.balanceMinor ?? 0) < 0
                    ? "text-red-700 dark:text-red-300"
                    : "text-emerald-700 dark:text-emerald-300"
                }
              >
                <Money minor={collectTarget.balanceMinor ?? 0} />
              </strong>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("purchase.branch")} *
              </label>
              <select
                required
                value={collectBranchId}
                onChange={(e) => setCollectBranchId(e.target.value)}
                className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs outline-none"
              >
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  {t("payment.amount")} *
                </label>
                <input
                  required
                  type="text"
                  dir="ltr"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={collectAmountMajor}
                  onChange={(e) => setCollectAmountMajor(e.target.value)}
                  className="num h-9 w-full rounded-xl border border-input bg-background px-3 text-sm font-bold outline-none focus:border-ring"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  {t("payment.methods")} *
                </label>
                <select
                  value={collectMethod}
                  onChange={(e) =>
                    setCollectMethod(e.target.value as PaymentMethod)
                  }
                  className="h-9 w-full rounded-xl border border-input bg-background px-2 text-xs font-semibold outline-none"
                >
                  <option value="cash">{t("status.cash")}</option>
                  <option value="wallet">{t("status.wallet")}</option>
                  <option value="bank_transfer">
                    {t("status.bank_transfer")}
                  </option>
                  <option value="visa">{t("status.visa")}</option>
                </select>
              </div>
            </div>
            {collectMethod !== "cash" && (
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  {t("payment.reference")}
                </label>
                <input
                  dir="ltr"
                  value={collectRef}
                  onChange={(e) => setCollectRef(e.target.value)}
                  placeholder={t("payment.referencePlaceholder")}
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 font-mono text-xs outline-none focus:border-ring"
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("app.notes")} ({t("app.optional")})
              </label>
              <input
                value={collectNote}
                onChange={(e) => setCollectNote(e.target.value)}
                className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
              />
            </div>
            {collectTxGuard.isUnconfirmed && (
              <UnconfirmedTransactionAlert
                verifying={collectTxGuard.verifying}
                onVerify={() =>
                  void collectTxGuard.verify({
                    onAlreadyCompleted: () => {
                      collectKeyRef.current = makeIdempotencyKey("col");
                      const target = collectTarget;
                      setCollectTarget(null);
                      refresh();
                      if (ledger && target && ledger.customer._id === target._id) {
                        openLedger(target);
                      }
                    },
                  })
                }
                onDismiss={collectTxGuard.clearUnconfirmed}
              />
            )}
            <div className="flex justify-end gap-2 pt-2">
              <AppButton
                type="button"
                variant="outline"
                onClick={() => {
                  collectTxGuard.clearUnconfirmed();
                  setCollectTarget(null);
                }}
              >
                {t("app.cancel")}
              </AppButton>
              <AppButton
                type="submit"
                loading={pending}
                disabled={collectTxGuard.isUnconfirmed}
              >
                {t("customer.confirmCollection")}
              </AppButton>
            </div>
          </form>
        )}
      </Modal>

      {/* Owner Balance Adjustment Modal */}
      <Modal
        open={!!adjustTarget}
        onClose={() => setAdjustTarget(null)}
        title={`${t("customer.adjustBalance")} — ${adjustTarget?.name || adjustTarget?.phone || ""}`}
        size="sm"
      >
        {adjustTarget && (
          <form onSubmit={onAdjustSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  {t("customer.adjustType")}
                </label>
                <select
                  value={adjustDirection}
                  onChange={(e) =>
                    setAdjustDirection(e.target.value as "credit" | "debit")
                  }
                  className="h-9 w-full rounded-xl border border-input bg-background px-2 text-xs font-semibold"
                >
                  <option value="credit">{t("customer.addCredit")}</option>
                  <option value="debit">{t("customer.addDebt")}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  {t("payment.amount")} *
                </label>
                <input
                  required
                  type="text"
                  dir="ltr"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={adjustAmountMajor}
                  onChange={(e) => setAdjustAmountMajor(e.target.value)}
                  className="num h-9 w-full rounded-xl border border-input bg-background px-3 text-sm font-bold"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("app.reason")} *
              </label>
              <input
                required
                minLength={3}
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs"
              />
            </div>
            {adjustTxGuard.isUnconfirmed && (
              <UnconfirmedTransactionAlert
                verifying={adjustTxGuard.verifying}
                onVerify={() =>
                  void adjustTxGuard.verify({
                    onAlreadyCompleted: () => {
                      adjustKeyRef.current = makeIdempotencyKey("adj");
                      setAdjustTarget(null);
                      setAdjustAmountMajor("");
                      setAdjustReason("");
                      refresh();
                    },
                  })
                }
                onDismiss={adjustTxGuard.clearUnconfirmed}
              />
            )}
            <div className="flex justify-end gap-2 pt-2">
              <AppButton
                type="button"
                variant="outline"
                onClick={() => {
                  adjustTxGuard.clearUnconfirmed();
                  setAdjustTarget(null);
                }}
              >
                {t("app.cancel")}
              </AppButton>
              <AppButton
                type="submit"
                loading={pending}
                disabled={adjustTxGuard.isUnconfirmed}
              >
                {t("app.confirm")}
              </AppButton>
            </div>
          </form>
        )}
      </Modal>

      {/* Customer Sales History Modal */}
      <Modal
        open={!!history}
        onClose={() => setHistory(null)}
        title={`${t("customer.salesHistory")} — ${history?.customer.name || history?.customer.phone || ""}`}
        size="lg"
      >
        {history && (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-border bg-muted/30 p-3">
              <div className="font-mono font-bold" dir="ltr">
                {history.customer.phone}
              </div>
              {history.customer.address && (
                <div className="text-muted-foreground">
                  {history.customer.address}
                </div>
              )}
            </div>

            {history.data.length === 0 ? (
              <p className="py-6 text-center text-muted-foreground">
                {t("app.noData")}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-start">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="py-2 text-start">
                        {t("purchase.invoiceNumber")}
                      </th>
                      <th className="py-2 text-start">{t("sales.soldAt")}</th>
                      <th className="py-2 text-start">{t("payment.methods")}</th>
                      <th className="py-2 text-start">{t("app.status")}</th>
                      <th className="py-2 text-end">{t("pos.lineTotal")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {history.data.map((inv) => (
                      <tr key={inv._id}>
                        <td className="py-2 font-mono font-semibold">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-2">
                          {formatDateTime(inv.soldAt, locale)}
                        </td>
                        <td className="py-2">
                          <StatusBadge value={inv.paymentMethod} />
                        </td>
                        <td className="py-2">
                          <StatusBadge value={inv.status} />
                        </td>
                        <td className="py-2 text-end">
                          <Money minor={inv.totalMinor} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
