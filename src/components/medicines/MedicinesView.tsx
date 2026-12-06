"use client";

import { useMemo, useState, useTransition } from "react";
import {
  FiArchive,
  FiCheckCircle,
  FiEdit2,
  FiMaximize,
  FiPlus,
  FiRefreshCw,
  FiTag,
  FiUpload,
} from "react-icons/fi";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import SegmentedTabs from "@/components/shared/segmented-tabs/SegmentedTabs";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import ReferenceCatalogPanel from "./ReferenceCatalogPanel";
import SearchInput from "@/components/shared/search-input/SearchInput";
import FilterSelect from "@/components/shared/filter-select/FilterSelect";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import MedicineRankBadge from "@/components/shared/medicine-rank-badge/MedicineRankBadge";
import Money from "@/components/shared/money/Money";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import AppForm from "@/components/shared/app-form/AppForm";
import AppInput from "@/components/shared/app-input/AppInput";
import AppMoneyInput from "@/components/shared/app-money-input/AppMoneyInput";
import AppCheckbox from "@/components/shared/app-checkbox/AppCheckbox";
import AppSelectOptions from "@/components/shared/app-select-options/AppSelectOptions";
import BarcodeScanner from "@/components/shared/barcode-scanner/BarcodeScanner";
import GS1DataPreview from "@/components/shared/barcode-scanner/GS1DataPreview";
import MedicineBarcodeManager from "@/components/shared/barcode-scanner/MedicineBarcodeManager";
import UnknownBarcodeDialog from "@/components/shared/barcode-scanner/UnknownBarcodeDialog";
import { useT } from "@/i18n/LocaleProvider";
import { useSingleFlight } from "@/hooks/useSingleFlight";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import {
  usePreservedState,
  useScrollRestoration,
} from "@/hooks/usePreservedState";
import { invalidateAfterMutation } from "@/lib/cacheInvalidation";
import {
  formatDosageFormLabel,
  getDosageFormOptions,
  getPackagingTypeOptions,
  normalizeDosageFormClient,
  normalizePackagingTypeClient,
} from "@/lib/dosageForm";
import { minorToInput, parseMinor } from "@/lib/money";
import $SCHEMAS_REPOSITORY from "@/schemas/schemas.repo";
import {
  archiveMedicineAction,
  createMedicineAction,
  getMedicinesAction,
  importMedicineCatalogAction,
  scanMedicineBarcodeAction,
  updateMedicineAction,
  verifyMedicineAction,
} from "@/services/actions/medicines.action";
import { confirmDialog, notify } from "@/services/utils/helpers/alerts";
import type { Paginated } from "@/services/types/api_interface";
import type {
  CatalogImportResult,
  Medicine,
  MedicineDataSource,
  ScanBarcodeResult,
} from "@/services/types/medicine_interface";
import type { PackagingType, RoleType } from "@/services/types/enums";

const COMPONENTS = {
  input: AppInput,
  money: AppMoneyInput,
  checkbox: AppCheckbox,
  select: AppSelectOptions,
};

export default function MedicinesView({
  initial,
  role,
}: {
  initial: Paginated<Medicine>;
  role: RoleType;
}) {
  const { t } = useT();
  const singleFlight = useSingleFlight();
  const canManage = role === "owner" || role === "super_admin";
  useScrollRestoration("medicines");

  const [activeTab, setActiveTab] = usePreservedState<"pharmacy" | "reference">(
    "medicines:tab",
    "pharmacy",
  );
  const [page, setPage] = usePreservedState<number>("medicines:page", 1);
  const [search, setSearch] = usePreservedState<string>("medicines:search", "");
  const [statusFilter, setStatusFilter] = usePreservedState<string>(
    "medicines:status",
    "active",
  );
  const [dosageFormFilter, setDosageFormFilter] = usePreservedState<string>(
    "medicines:dosageForm",
    "",
  );
  const [sort, setSort] = usePreservedState<string>(
    "medicines:sort",
    "brandName:asc",
  );
  const [mutationPending, startTransition] = useTransition();

  const [modal, setModal] = useState<"create" | Medicine | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [unknownScan, setUnknownScan] = useState<ScanBarcodeResult | null>(null);
  const [prefilledScan, setPrefilledScan] = useState<ScanBarcodeResult | null>(
    null,
  );
  const [barcodeTarget, setBarcodeTarget] = useState<Medicine | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importSource, setImportSource] =
    useState<MedicineDataSource>("imported_unverified");
  const [importResult, setImportResult] = useState<CatalogImportResult | null>(
    null,
  );
  const [importing, setImporting] = useState(false);

  const schema = useMemo(
    () => $SCHEMAS_REPOSITORY.Pharmacy.medicineSchema(t),
    [t],
  );

  const medQuery = useCachedQuery<Paginated<Medicine>>({
    domain: "medicines:list",
    params: {
      page,
      limit: 25,
      sort,
      search: search || undefined,
      status: statusFilter || undefined,
      dosageForm: dosageFormFilter || undefined,
    },
    tags: ["medicines"],
    staleTimeMs: 120_000,
    gcTimeMs: 600_000,
    initialData: initial,
    initialParamsMatch:
      page === 1 &&
      !search &&
      statusFilter === "active" &&
      !dosageFormFilter &&
      sort === "brandName:asc",
    enabled: activeTab === "pharmacy",
    fetcher: async () => {
      const res = await getMedicinesAction({
        page,
        limit: 25,
        sort,
        search: search || undefined,
        status: statusFilter || undefined,
        dosageForm: dosageFormFilter || undefined,
      });
      return res.ok ? { ok: true, data: res.data.data } : res;
    },
  });

  const data = medQuery.data ?? initial;
  const pending = mutationPending || medQuery.isLoading || medQuery.isRefreshing;

  const refresh = (nextPage?: number) => {
    invalidateAfterMutation("medicine_mutated");
    if (nextPage !== undefined && nextPage !== page) {
      setPage(nextPage);
    } else {
      void medQuery.refetch({ force: true });
    }
  };

  const onSubmit = async (values: any) => {
    const isStrip = Boolean(values.isStripBased);
    const parsedStrips = isStrip
      ? Math.max(2, parseInt(String(values.stripsPerPack ?? "2"), 10) || 2)
      : 1;
    const payload = {
      brandName: values.brandName.trim(),
      brandNameAr: values.brandNameAr?.trim() || undefined,
      genericName: values.genericName?.trim() || undefined,
      barcode: values.barcode?.trim() || undefined,
      activeIngredient: values.activeIngredient?.trim() || undefined,
      concentration: values.concentration?.trim() || undefined,
      dosageForm: values.dosageForm?.trim() || undefined,
      packageSize: values.packageSize?.trim() || undefined,
      manufacturer: values.manufacturer?.trim() || undefined,
      unitOfMeasurement: values.unitOfMeasurement?.trim() || undefined,
      registrationNumber: values.registrationNumber?.trim() || undefined,
      isStripBased: isStrip,
      stripsPerPack: parsedStrips,
      packagingType: (values.packagingType ||
        (isStrip ? "strip_pack" : "whole_pack")) as PackagingType,
      defaultPurchasePriceMinor: values.purchasePriceMajor
        ? (parseMinor(values.purchasePriceMajor) ?? 0)
        : 0,
      defaultSellingPriceMinor: values.sellingPriceMajor
        ? (parseMinor(values.sellingPriceMajor) ?? 0)
        : 0,
      defaultStripSellingPriceMinor:
        isStrip && values.stripSellingPriceMajor?.trim()
          ? (parseMinor(values.stripSellingPriceMajor) ?? null)
          : null,
      minStockThreshold: Number(values.minStockThreshold ?? 10),
    };

    if (modal === "create") {
      const res = await createMedicineAction(payload);
      if (!res.ok) {
        notify.apiError(res.error);
        return false;
      }
      notify.success(t("app.createdSuccess"));
    } else if (modal) {
      const res = await updateMedicineAction(modal._id, payload);
      if (!res.ok) {
        notify.apiError(res.error);
        return false;
      }
      notify.success(t("app.updatedSuccess"));
    }
    setModal(null);
    setPrefilledScan(null);
    refresh();
    return true;
  };

  const onToggleArchive = async (m: Medicine) => {
    if (singleFlight.isInFlight(`archive:${m._id}`)) return;
    const next = m.status === "active" ? "archived" : "active";
    const ok = await confirmDialog({
      title: m.brandName,
      text: t("medicine.confirmArchive"),
      confirmText: t("app.confirm"),
      cancelText: t("app.cancel"),
      danger: next === "archived",
    });
    if (!ok) return;
    void singleFlight.run(`archive:${m._id}`, () =>
      new Promise<void>((resolve) => {
        startTransition(async () => {
          try {
            const res = await archiveMedicineAction(m._id, next);
            if (!res.ok) return notify.apiError(res.error);
            notify.success(t("app.updatedSuccess"));
            refresh();
          } finally {
            resolve();
          }
        });
      }),
    );
  };

  const handleManualBarcodeLookup = async (code: string) => {
    const res = await scanMedicineBarcodeAction(code);
    if (!res.ok) return notify.apiError(res.error);
    if (res.data.data.exists && res.data.data.medicine) {
      setPrefilledScan(null);
      setModal(res.data.data.medicine);
    } else {
      setUnknownScan(res.data.data);
    }
  };

  const handleVerifyMedicine = (m: Medicine) => {
    void singleFlight.run(`verify:${m._id}`, () =>
      new Promise<void>((resolve) => {
        startTransition(async () => {
          try {
            const res = await verifyMedicineAction(m._id, {
              verificationStatus: "verified",
            });
            if (!res.ok) return notify.apiError(res.error);
            notify.success(t("medicine.verifiedSuccess"));
            refresh();
          } finally {
            resolve();
          }
        });
      }),
    );
  };

  const runCatalogImport = async (dryRun: boolean) => {
    if (!importFile) return;
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append("file", importFile);
      fd.append("dataSource", importSource);
      fd.append("dryRun", String(dryRun));
      const res = await importMedicineCatalogAction(fd);
      if (!res.ok) return notify.apiError(res.error);
      setImportResult(res.data.data);
      if (!dryRun) {
        notify.success(t("app.savedSuccess"));
        refresh(1);
      }
    } finally {
      setImporting(false);
    }
  };

  const columns: Column<Medicine>[] = [
    {
      key: "brandName",
      header: t("pos.medicine"),
      sortKey: "brandName",
      cell: (m) => (
        <div>
          <div className="flex flex-wrap items-center gap-1.5 font-semibold">
            <span>{m.brandName}</span>
            {m.brandNameAr && (
              <span className="text-xs font-normal text-muted-foreground">
                ({m.brandNameAr})
              </span>
            )}
            <StatusBadge value={m.scope} />
            {m.isStripBased && (m.stripsPerPack ?? 1) >= 2 && (
              <span className="rounded-full border border-main-color/30 bg-main-color/10 px-2 py-0.5 text-[10px] font-bold text-main-color">
                {t("packaging.stripsBadge", { count: m.stripsPerPack ?? 1 })}
              </span>
            )}
            {m.dosageFormReviewRequired && (
              <StatusBadge
                value="pending_review"
                label={t("dosageForm.reviewRequired")}
              />
            )}
            {m.verificationStatus && m.verificationStatus !== "verified" && (
              <StatusBadge
                value="pending_review"
                label={t("scanner.unverified")}
              />
            )}
          </div>
          <div className="text-xs text-muted-foreground">
            {m.genericName || "—"}
            {m.concentration ? ` · ${m.concentration}` : ""}
            {m.dosageForm ? ` · ${formatDosageFormLabel(m.dosageForm, t)}` : ""}
            {m.packageSize ? ` · ${m.packageSize}` : ""}
          </div>
        </div>
      ),
    },
    {
      key: "activeIngredient",
      header: t("medicine.activeIngredient"),
      hideable: true,
      cell: (m) => <span className="text-xs">{m.activeIngredient || "—"}</span>,
    },
    {
      key: "barcode",
      header: t("medicine.barcode"),
      cell: (m) => (
        <div className="font-mono text-xs">
          <div>{m.barcode || "—"}</div>
          {!!m.alternativeBarcodes?.length && (
            <div className="text-[11px] text-muted-foreground">
              +{m.alternativeBarcodes.length} {t("medicine.altBarcodes")}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "sellingPrice",
      header: t("inventory.sellingPrice"),
      sortKey: "defaultSellingPriceMinor",
      cell: (m) => <Money minor={m.defaultSellingPriceMinor} />,
    },
    // Strict Staff confidentiality (BR-06): never render purchase price column for staff
    ...(canManage
      ? [
          {
            key: "purchasePrice",
            header: t("purchase.purchasePrice"),
            cell: (m: Medicine) => (
              <Money
                minor={m.defaultPurchasePriceMinor}
                className="text-muted-foreground"
              />
            ),
          },
        ]
      : []),
    ...(role === "owner"
      ? [
          {
            key: "discountRank",
            header: t("rank.label"),
            cell: (m: Medicine) =>
              m.discountRank ? (
                <MedicineRankBadge
                  rank={m.discountRank}
                  discountPctBps={m.effectiveDiscountPctBps}
                  showPercent
                  compact
                />
              ) : (
                <span className="text-xs text-muted-foreground">—</span>
              ),
          },
        ]
      : []),
    {
      key: "status",
      header: t("app.status"),
      cell: (m) => <StatusBadge value={m.status} />,
    },
    ...(canManage
      ? [
          {
            key: "actions",
            header: t("app.actions"),
            align: "end" as const,
            cell: (m: Medicine) => (
              <div className="flex justify-end gap-1.5">
                <AppButton
                  size="sm"
                  variant="outline"
                  title={t("scanner.manageBarcodes")}
                  onClick={() => setBarcodeTarget(m)}
                >
                  <FiTag className="size-3.5" />
                </AppButton>
                <AppButton
                  size="sm"
                  variant="outline"
                  onClick={() => setModal(m)}
                >
                  <FiEdit2 className="size-3.5" />
                </AppButton>
                {(role === "super_admin" || m.scope === "tenant") &&
                  m.verificationStatus &&
                  m.verificationStatus !== "verified" && (
                    <AppButton
                      size="sm"
                      variant="outline"
                      title={t("medicine.verifyBtn")}
                      onClick={() => handleVerifyMedicine(m)}
                    >
                      <FiCheckCircle className="size-3.5 text-emerald-600" />
                    </AppButton>
                  )}
                {(role === "super_admin" || m.scope === "tenant") && (
                  <AppButton
                    size="sm"
                    variant="outline"
                    onClick={() => onToggleArchive(m)}
                  >
                    <FiArchive className="size-3.5" />
                  </AppButton>
                )}
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-4 p-4 lg:p-6">
      <SegmentedTabs
        value={activeTab}
        onChange={(v) => setActiveTab(v as "pharmacy" | "reference")}
        options={[
          { value: "pharmacy", label: t("catalog.tabPharmacy") },
          { value: "reference", label: t("catalog.tabReference") },
        ]}
      />

      {activeTab === "reference" ? (
        <ReferenceCatalogPanel
          canImport={canManage}
          onAddedToPharmacy={() => refresh(1)}
        />
      ) : (
        <>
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
        storageKey="medicines-catalog"
        toolbar={
          <div className="flex flex-1 flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput
                value={search}
                onChange={(v) => {
                  setPage(1);
                  setSearch(v);
                }}
                placeholder={t("pos.scanPlaceholder")}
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
                  { value: "archived", label: t("status.archived") },
                ]}
              />
              <FilterSelect
                value={dosageFormFilter}
                onChange={(v) => {
                  setPage(1);
                  setDosageFormFilter(v);
                }}
                allLabel={t("dosageForm.allForms")}
                options={getDosageFormOptions(t)}
              />
            </div>
            {canManage && (
              <div className="flex flex-wrap items-center gap-2">
                <AppButton
                  variant="outline"
                  onClick={() => {
                    setImportFile(null);
                    setImportResult(null);
                    setImportOpen(true);
                  }}
                >
                  <FiUpload className="size-4" />
                  {t("medicine.importCatalog")}
                </AppButton>
                <AppButton
                  variant="outline"
                  onClick={() => setScannerOpen(true)}
                >
                  <FiMaximize className="size-4" />
                  {t("medicine.scanToAdd")}
                </AppButton>
                <AppButton
                  onClick={() => {
                    setPrefilledScan(null);
                    setModal("create");
                  }}
                >
                  <FiPlus className="size-4" />
                  {t("medicine.newMedicine")}
                </AppButton>
              </div>
            )}
          </div>
        }
      />

      <TablePagination meta={data.meta} onPage={setPage} />
        </>
      )}

      <Modal
        open={!!modal}
        onClose={() => {
          setModal(null);
          setPrefilledScan(null);
        }}
        title={
          modal === "create"
            ? t("medicine.newMedicine")
            : t("medicine.editMedicine")
        }
        size="lg"
      >
        {modal && (
          <div className="space-y-4">
            {modal === "create" &&
              (prefilledScan ? (
                <div className="space-y-2">
                  <GS1DataPreview parsed={prefilledScan.parsed} />
                  <div className="flex justify-end">
                    <AppButton
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setModal(null);
                        setScannerOpen(true);
                      }}
                    >
                      <FiRefreshCw className="size-3.5" />
                      {t("scanner.rescan")}
                    </AppButton>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-end">
                  <AppButton
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setModal(null);
                      setScannerOpen(true);
                    }}
                  >
                    <FiMaximize className="size-3.5" />
                    {t("medicine.scanToAdd")}
                  </AppButton>
                </div>
              ))}

            <AppForm
              key={
                modal === "create"
                  ? `create-med-${prefilledScan?.parsed.barcode ?? "manual"}`
                  : modal._id
              }
              schema={schema}
              draft={{
                formType: "medicine",
                draftId: modal === "create" ? "new" : `edit_${modal._id}`,
              }}
              defaultValues={
                modal === "create"
                  ? {
                      brandName: "",
                      brandNameAr: "",
                      genericName: "",
                      barcode: prefilledScan?.parsed.barcode ?? "",
                      activeIngredient: "",
                      concentration: "",
                      dosageForm: "Tablet",
                      packageSize: "",
                      manufacturer: "",
                      unitOfMeasurement: "box",
                      registrationNumber: "",
                      isStripBased: false,
                      stripsPerPack: "1",
                      packagingType: "whole_pack",
                      purchasePriceMajor: "",
                      sellingPriceMajor: "",
                      stripSellingPriceMajor: "",
                      minStockThreshold: "10",
                    }
                  : {
                      brandName: modal.brandName,
                      brandNameAr: modal.brandNameAr ?? "",
                      genericName: modal.genericName ?? "",
                      barcode: modal.barcode ?? "",
                      activeIngredient: modal.activeIngredient ?? "",
                      concentration: modal.concentration ?? "",
                      dosageForm:
                        normalizeDosageFormClient(modal.dosageForm) || "Other",
                      packageSize: modal.packageSize ?? "",
                      manufacturer: modal.manufacturer ?? "",
                      unitOfMeasurement: modal.unitOfMeasurement ?? "box",
                      registrationNumber: modal.registrationNumber ?? "",
                      isStripBased: Boolean(modal.isStripBased),
                      stripsPerPack: String(
                        modal.isStripBased
                          ? Math.max(2, modal.stripsPerPack ?? 2)
                          : 1,
                      ),
                      packagingType: normalizePackagingTypeClient(
                        modal.packagingType,
                        modal.dosageForm,
                        modal.isStripBased,
                      ),
                      purchasePriceMajor: minorToInput(
                        modal.defaultPurchasePriceMinor ?? 0,
                      ),
                      sellingPriceMajor: minorToInput(
                        modal.defaultSellingPriceMinor ?? 0,
                      ),
                      stripSellingPriceMajor:
                        modal.defaultStripSellingPriceMinor &&
                        modal.defaultStripSellingPriceMinor > 0
                          ? minorToInput(modal.defaultStripSellingPriceMinor)
                          : "",
                      minStockThreshold: String(modal.minStockThreshold ?? 10),
                    }
              }
              components={COMPONENTS}
              buttonText={t("app.save")}
              onSubmit={onSubmit}
              layoutClassName="grid grid-cols-1 gap-3 sm:grid-cols-2"
              fields={[
                {
                  name: "brandName",
                  type: "input",
                  label: t("medicine.brandName"),
                },
                {
                  name: "brandNameAr",
                  type: "input",
                  label: t("medicine.brandNameAr"),
                },
                {
                  name: "genericName",
                  type: "input",
                  label: t("medicine.genericName"),
                },
                {
                  name: "barcode",
                  type: "input",
                  label: t("medicine.barcode"),
                  props: { dir: "ltr" },
                },
                {
                  name: "activeIngredient",
                  type: "input",
                  label: t("medicine.activeIngredient"),
                },
                {
                  name: "concentration",
                  type: "input",
                  label: t("medicine.concentration"),
                },
                {
                  name: "dosageForm",
                  type: "select",
                  label: t("medicine.dosageForm"),
                  props: {
                    options: getDosageFormOptions(t),
                  },
                },
                {
                  name: "packageSize",
                  type: "input",
                  label: t("medicine.packageSize"),
                },
                {
                  name: "manufacturer",
                  type: "input",
                  label: t("medicine.manufacturer"),
                },
                {
                  name: "unitOfMeasurement",
                  type: "input",
                  label: t("medicine.unit"),
                },
                {
                  name: "registrationNumber",
                  type: "input",
                  label: t("medicine.registrationNumber"),
                  props: { dir: "ltr" },
                },
                {
                  name: "minStockThreshold",
                  type: "input",
                  label: t("medicine.minThreshold"),
                  props: { type: "number", dir: "ltr" },
                },
                {
                  name: "purchasePriceMajor",
                  type: "money",
                  label: t("medicine.defaultPurchasePrice"),
                },
                {
                  name: "sellingPriceMajor",
                  type: "money",
                  label: t("medicine.defaultSellingPrice"),
                },
                {
                  name: "isStripBased",
                  type: "checkbox",
                  label: t("packaging.isStripBased"),
                },
                {
                  name: "stripsPerPack",
                  type: "input",
                  label: t("packaging.stripsPerPack"),
                  props: { type: "number", min: 1, max: 100, dir: "ltr" },
                },
                {
                  name: "packagingType",
                  type: "select",
                  label: t("packaging.type"),
                  props: {
                    options: getPackagingTypeOptions(t),
                  },
                },
                {
                  name: "stripSellingPriceMajor",
                  type: "money",
                  label: t("packaging.stripPriceOverride"),
                },
              ]}
            />
          </div>
        )}
      </Modal>

      <MedicineBarcodeManager
        open={!!barcodeTarget}
        onClose={() => setBarcodeTarget(null)}
        medicine={barcodeTarget}
        role={role}
        onUpdated={(updated) => {
          setBarcodeTarget(updated);
          refresh();
        }}
      />

      <BarcodeScanner
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        mode="lookup-or-create"
        onNewBarcode={(result) => setUnknownScan(result)}
        onExistingMedicine={(medicine) => {
          setPrefilledScan(null);
          setModal(medicine);
        }}
      />

      <UnknownBarcodeDialog
        open={!!unknownScan}
        onClose={() => setUnknownScan(null)}
        scanResult={unknownScan}
        canManage={canManage}
        onRequestCreateMedicine={(result) => {
          setPrefilledScan(result);
          setModal("create");
        }}
        onResolved={() => refresh()}
        onRetryScan={() => setScannerOpen(true)}
        onManualBarcode={(code) => void handleManualBarcodeLookup(code)}
      />

      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={t("medicine.importCatalog")}
        size="lg"
      >
        <div className="space-y-4 text-sm">
          <p className="text-xs text-muted-foreground">
            {t("medicine.importHint")}
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("medicine.importSource")}
              </label>
              <select
                value={importSource}
                onChange={(e) =>
                  setImportSource(e.target.value as MedicineDataSource)
                }
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
              >
                <option value="imported_unverified">
                  {t("medicine.sourceImported")}
                </option>
                <option value="verified_local">{t("medicine.sourceLocal")}</option>
                {role === "super_admin" && (
                  <option value="eda_official">{t("medicine.sourceEda")}</option>
                )}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                CSV / Excel (.xlsx) / JSON
              </label>
              <input
                type="file"
                accept=".csv,.xlsx,.json,application/json,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={(e) => {
                  setImportFile(e.target.files?.[0] ?? null);
                  setImportResult(null);
                }}
                className="h-10 w-full rounded-xl border border-input bg-background px-2.5 py-2 text-xs"
              />
            </div>
          </div>

          {importResult && (
            <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-3 text-xs">
              <div className="font-semibold">
                {t("medicine.importSummary", {
                  total: importResult.totalRows,
                  created: importResult.createdCount,
                  updated: importResult.updatedCount,
                  skipped:
                    importResult.skippedVerifiedCount +
                    importResult.skippedConflictCount,
                  errors: importResult.errorCount,
                })}
              </div>
              {importResult.errors.length > 0 && (
                <div className="max-h-28 overflow-y-auto rounded-lg bg-red-500/10 p-2 text-red-700 dark:text-red-300">
                  {importResult.errors.slice(0, 10).map((e, i) => (
                    <div key={i}>
                      Row {e.row}: {e.error}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <AppButton
              type="button"
              variant="outline"
              onClick={() => setImportOpen(false)}
            >
              {t("app.close")}
            </AppButton>
            <AppButton
              type="button"
              variant="outline"
              loading={importing}
              disabled={!importFile}
              onClick={() => void runCatalogImport(true)}
            >
              {t("medicine.importPreview")}
            </AppButton>
            <AppButton
              type="button"
              loading={importing}
              disabled={!importFile}
              onClick={() => void runCatalogImport(false)}
            >
              <FiUpload className="size-4" />
              {t("medicine.importRun")}
            </AppButton>
          </div>
        </div>
      </Modal>
    </div>
  );
}
