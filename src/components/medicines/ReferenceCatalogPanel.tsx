"use client";

import { useEffect, useState, useTransition } from "react";
import { FiAlertTriangle, FiCheckCircle, FiDatabase, FiPlus, FiUpload } from "react-icons/fi";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import SearchInput from "@/components/shared/search-input/SearchInput";
import FilterSelect from "@/components/shared/filter-select/FilterSelect";
import Money from "@/components/shared/money/Money";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import { useT } from "@/i18n/LocaleProvider";
import {
  confirmLinkCatalogMedicineAction,
  importReferenceCatalogAction,
  searchCatalogAction,
} from "@/services/actions/catalog.action";
import { notify } from "@/services/utils/helpers/alerts";
import type { Paginated } from "@/services/types/api_interface";
import type {
  CatalogImportReport,
  ReferenceCatalogEntry,
} from "@/services/types/catalog_interface";

export default function ReferenceCatalogPanel({
  canImport,
  onAddedToPharmacy,
}: {
  canImport: boolean;
  onAddedToPharmacy?: () => void;
}) {
  const { t } = useT();
  const [data, setData] = useState<Paginated<ReferenceCatalogEntry>>({
    data: [],
    count: 0,
    meta: { page: 1, limit: 25, total: 0, totalPages: 1 },
  });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [barcodeFilter, setBarcodeFilter] = useState("");
  const [pending, startTransition] = useTransition();

  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [dryRun, setDryRun] = useState(true);
  const [importing, setImporting] = useState(false);
  const [report, setReport] = useState<CatalogImportReport | null>(null);

  const load = (nextPage = page) => {
    startTransition(async () => {
      const res = await searchCatalogAction({
        page: nextPage,
        limit: 25,
        search: search || undefined,
        hasBarcode:
          barcodeFilter === "with_barcode"
            ? "true"
            : barcodeFilter === "without_barcode"
              ? "false"
              : undefined,
        hasDuplicateBarcode:
          barcodeFilter === "duplicate_barcode" ? "true" : undefined,
      });
      if (res.ok) setData(res.data.data);
      else notify.apiError(res.error);
    });
  };

  useEffect(() => {
    load(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, search, barcodeFilter]);

  const handleLinkToPharmacy = (entry: ReferenceCatalogEntry) => {
    startTransition(async () => {
      const res = await confirmLinkCatalogMedicineAction({
        catalogRefId: entry._id,
        brandName: entry.nameEn,
        brandNameAr: entry.nameAr || undefined,
        activeIngredient: entry.activeIngredient || undefined,
        manufacturer: entry.manufacturer || undefined,
        dosageForm: entry.dosageForm || undefined,
        concentration: entry.strength || undefined,
        isStripBased: entry.isStripBased,
        stripsPerPack: entry.isStripBased
          ? Math.max(2, entry.stripsPerPack ?? entry.unitsPerPackage ?? 2)
          : 1,
        packagingType: entry.packagingType,
        defaultSellingPriceMinor: entry.referencePriceMinor || 0,
        barcode: entry.barcode || undefined,
      });
      if (!res.ok) return notify.apiError(res.error);
      notify.success(
        res.data.data.created
          ? t("catalog.confirmedCreated")
          : t("catalog.confirmedLinked"),
      );
      onAddedToPharmacy?.();
    });
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile) return;
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append("file", importFile);
      fd.append("dryRun", String(dryRun));
      const res = await importReferenceCatalogAction(fd);
      if (!res.ok) {
        notify.apiError(res.error);
        return;
      }
      setReport(res.data.data);
      if (!dryRun) {
        notify.success(t("catalog.importSuccess"));
        load(1);
      }
    } finally {
      setImporting(false);
    }
  };

  const columns: Column<ReferenceCatalogEntry>[] = [
    {
      key: "name",
      header: t("medicine.brandName"),
      cell: (r) => (
        <div className="min-w-0">
          <div className="font-semibold text-foreground">{r.nameEn}</div>
          {r.nameAr && (
            <div className="text-xs text-muted-foreground">{r.nameAr}</div>
          )}
        </div>
      ),
    },
    {
      key: "activeIngredient",
      header: t("medicine.activeIngredient"),
      cell: (r) => (
        <span className="text-xs text-muted-foreground">
          {r.activeIngredient || "—"}
        </span>
      ),
    },
    {
      key: "manufacturer",
      header: t("medicine.manufacturer"),
      cell: (r) => <span className="text-xs">{r.manufacturer || "—"}</span>,
    },
    {
      key: "barcode",
      header: t("medicine.barcode"),
      cell: (r) =>
        r.barcode ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-xs" dir="ltr">
              {r.barcode}
            </span>
            {r.hasDuplicateBarcode && (
              <span
                title={t("catalog.duplicateBarcodeBadge")}
                className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300"
              >
                <FiAlertTriangle className="size-3" />
                {t("catalog.duplicateBarcodeShort")}
              </span>
            )}
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: "price",
      header: t("catalog.refPrice"),
      align: "end",
      cell: (r) =>
        r.referencePriceMinor ? (
          <Money minor={r.referencePriceMinor} />
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: "actions",
      header: t("app.actions"),
      align: "end",
      cell: (r) => (
        <AppButton
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() => handleLinkToPharmacy(r)}
        >
          <FiPlus className="size-3.5" />
          {t("catalog.addToPharmacy")}
        </AppButton>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/30 px-4 py-2.5 text-xs text-muted-foreground">
        <FiDatabase className="size-4 shrink-0 text-main-color" />
        <span>{t("catalog.referenceBanner")}</span>
      </div>

      <DataTable
        columns={columns}
        rows={data.data}
        rowKey={(r) => r._id}
        loading={pending}
        storageKey="reference-medicine-catalog"
        toolbar={
          <div className="flex flex-1 flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput
                value={search}
                onChange={(v) => {
                  setPage(1);
                  setSearch(v);
                }}
                placeholder={t("catalog.searchPlaceholder")}
              />
              <FilterSelect
                value={barcodeFilter}
                onChange={(v) => {
                  setPage(1);
                  setBarcodeFilter(v);
                }}
                allLabel={t("app.all")}
                options={[
                  { value: "with_barcode", label: t("catalog.withBarcode") },
                  {
                    value: "without_barcode",
                    label: t("catalog.withoutBarcode"),
                  },
                  {
                    value: "duplicate_barcode",
                    label: t("catalog.duplicateBarcodes"),
                  },
                ]}
              />
            </div>
            {canImport && (
              <AppButton
                variant="outline"
                onClick={() => {
                  setImportFile(null);
                  setReport(null);
                  setDryRun(true);
                  setImportOpen(true);
                }}
              >
                <FiUpload className="size-4" />
                {t("catalog.importDataset")}
              </AppButton>
            )}
          </div>
        }
      />

      <TablePagination meta={data.meta} onPage={setPage} />

      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={t("catalog.importDataset")}
      >
        <form onSubmit={handleImport} className="space-y-4">
          <p className="text-xs text-muted-foreground">
            {t("catalog.importHint")}
          </p>
          <input
            type="file"
            accept=".json,application/json"
            required
            onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
            className="block w-full rounded-xl border border-input bg-background p-2 text-xs"
          />
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={dryRun}
              onChange={(e) => setDryRun(e.target.checked)}
              className="size-4 rounded"
            />
            {t("catalog.dryRunPreview")}
          </label>

          {report && (
            <div className="space-y-1.5 rounded-xl border border-border bg-muted/30 p-3 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300">
                <FiCheckCircle className="size-4" />
                {report.dryRun
                  ? t("catalog.dryRunComplete")
                  : t("catalog.importSuccess")}
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <div>
                  {t("catalog.reportTotal")}: <strong>{report.totalRecords}</strong>
                </div>
                <div>
                  {t("catalog.reportWithBarcode")}:{" "}
                  <strong>{report.recordsWithBarcode}</strong>
                </div>
                <div>
                  {t("catalog.reportValid")}: <strong>{report.validBarcodes}</strong>
                </div>
                <div>
                  {t("catalog.reportInvalid")}:{" "}
                  <strong>{report.invalidBarcodes}</strong>
                </div>
                <div>
                  {t("catalog.reportDuplicates")}:{" "}
                  <strong>
                    {report.duplicateBarcodeValues} (
                    {report.recordsSharingDuplicateBarcode})
                  </strong>
                </div>
                {!report.dryRun && (
                  <div>
                    {t("catalog.reportImported")}:{" "}
                    <strong>
                      {(report.upsertedCount ?? 0) + (report.modifiedCount ?? 0)}
                    </strong>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <AppButton
              type="button"
              variant="outline"
              onClick={() => setImportOpen(false)}
            >
              {t("app.close")}
            </AppButton>
            <AppButton type="submit" loading={importing} disabled={!importFile}>
              {dryRun ? t("catalog.runDryRun") : t("catalog.runImport")}
            </AppButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
