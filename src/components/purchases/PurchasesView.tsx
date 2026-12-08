"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  FiAlertTriangle,
  FiCamera,
  FiCheckCircle,
  FiEdit2,
  FiExternalLink,
  FiEye,
  FiMaximize,
  FiPlus,
  FiSlash,
  FiTrash2,
  FiXCircle,
  FiZoomIn,
  FiZoomOut,
} from "react-icons/fi";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import SegmentedTabs from "@/components/shared/segmented-tabs/SegmentedTabs";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import PurchaseReturnsPanel from "./PurchaseReturnsPanel";
import QuickCreateMedicineModal from "./QuickCreateMedicineModal";
import UnifiedMedicineReviewModal, {
  type PurchaseTransferHints,
  type UnifiedReviewRequest,
} from "./UnifiedMedicineReviewModal";
import SearchInput from "@/components/shared/search-input/SearchInput";
import FilterSelect from "@/components/shared/filter-select/FilterSelect";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import MedicineRankBadge from "@/components/shared/medicine-rank-badge/MedicineRankBadge";
import Money from "@/components/shared/money/Money";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import ReasonDialog from "@/components/shared/modal/ReasonDialog";
import MedicinePicker from "@/components/shared/medicine-picker/MedicinePicker";
import BarcodeInput from "@/components/shared/barcode-scanner/BarcodeInput";
import CameraScannerDialog from "@/components/shared/barcode-scanner/CameraScannerDialog";
import GS1DataPreview from "@/components/shared/barcode-scanner/GS1DataPreview";
import UnknownBarcodeDialog from "@/components/shared/barcode-scanner/UnknownBarcodeDialog";
import CachedDataNotice from "@/components/cache/CachedDataNotice";
import UnconfirmedTransactionAlert from "@/components/network/UnconfirmedTransactionAlert";
import AIProcessingOverlay from "@/components/shared/ai-processing/AIProcessingOverlay";
import DraftRecoveryBanner from "@/components/shared/draft/DraftRecoveryBanner";
import DraftStatusBadge from "@/components/shared/draft/DraftStatusBadge";
import { useT } from "@/i18n/LocaleProvider";
import { useAiProcessing } from "@/hooks/useAiProcessing";
import { useAutoSaveDraft } from "@/hooks/useAutoSaveDraft";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import { usePreservedState, useScrollRestoration } from "@/hooks/usePreservedState";
import { useSingleFlight } from "@/hooks/useSingleFlight";
import { useTransactionGuard } from "@/hooks/useTransactionGuard";
import { invalidateAfterMutation } from "@/lib/cacheInvalidation";
import { formatDate, futureISO, todayISO } from "@/lib/format";
import { compressInvoiceFile } from "@/lib/image-compress";
import { formatRate, minorToInput, parseMinor, parseRateBps, percentOf } from "@/lib/money";
import {
  getScannerPricingErrorKey,
  getScannerPricingReadOnlySummary,
  initScannerPricingState,
  updateScannerDiscountInput,
  updateScannerDiscountMode,
  updateScannerPurchasePrice,
  updateScannerSellingPrice,
  validateScannerPricing,
  type ScannerDiscountMode,
  type ScannerPricingInputMode,
  type ScannerPricingState,
} from "@/lib/scannerPricing";
import { useAppSelector } from "@/redux/store/hooks";
import { scanCatalogBarcodeAction } from "@/services/actions/catalog.action";
import { scanMedicineBarcodeAction } from "@/services/actions/medicines.action";
import {
  approvePurchaseAction,
  cancelPurchaseAction,
  createOcrJobAction,
  createPurchaseAction,
  getPurchaseAction,
  getPurchasesAction,
  rejectPurchaseAction,
  updatePurchaseAction,
} from "@/services/actions/purchases.action";
import { confirmDialog, notify } from "@/services/utils/helpers/alerts";
import { isConnectivityError } from "@/services/utils/httpError";
import { safeAction } from "@/services/utils/safeAction";
import { isObjectId } from "@/services/utils/helpers/validators";
import type { Paginated } from "@/services/types/api_interface";
import type {
  Medicine,
  ParsedBarcodeInfo,
  ScanBarcodeResult,
} from "@/services/types/medicine_interface";
import type {
  OcrCatalogMatch,
  OcrMatchCandidate,
  PurchaseInvoice,
} from "@/services/types/purchase_interface";
import type { Supplier } from "@/services/types/supplier_interface";

interface DraftItem {
  medicineId: string;
  medicineLabel: string;
  brandNameAr?: string;
  manufacturer?: string;
  dosageForm?: string;
  concentration?: string;
  barcode?: string;
  packageSize?: string;
  isStripBased?: boolean;
  stripsPerPack?: number;
  typedQuery?: string;
  extractedName?: string;
  extractedBarcode?: string | null;
  extractedActiveIngredient?: string | null;
  extractedStrength?: string | null;
  extractedDosageForm?: string | null;
  quantity: number;
  bonusQuantity: number;
  purchasePriceMajor: string;
  discountPct: string;
  /** Empty string => omit sellingPriceMinor (preserves existing branch selling price!) */
  sellingPriceMajor: string;
  /** Tracks scanner-sourced items so bidirectional %/EGP discount pricing rules apply strictly to them. */
  pricingSource?: "barcode_scan" | "manual" | "ocr";
  pharmacistDiscountInput?: string;
  pharmacistDiscountMode?: ScannerDiscountMode;
  pricingInputMode?: ScannerPricingInputMode;
  batchNumber: string;
  expiryDate: string;
  lowConfidence?: boolean;
  matchCandidates?: OcrMatchCandidate[];
  catalogMatch?: OcrCatalogMatch | null;
  catalogMatches?: OcrCatalogMatch[];
  needsReviewConfirm?: boolean;
  ambiguousMatch?: boolean;
  unrecognized?: boolean;
  duplicateItem?: boolean;
  isExpired?: boolean;
  isNearExpiry?: boolean;
  rowError?: string;
}

const makePurchaseIdempotencyKey = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? `pur-${crypto.randomUUID().slice(0, 32)}`
    : `pur-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const emptyItem = (): DraftItem => ({
  medicineId: "",
  medicineLabel: "",
  quantity: 1,
  bonusQuantity: 0,
  purchasePriceMajor: "",
  discountPct: "0",
  sellingPriceMajor: "",
  batchNumber: `B-${Date.now().toString().slice(-4)}`,
  expiryDate: futureISO(365),
});

export default function PurchasesView({
  initial,
  suppliers,
}: {
  initial: Paginated<PurchaseInvoice>;
  suppliers: Supplier[];
}) {
  const { t, locale } = useT();
  const profile = useAppSelector((s) => s.user.profile);
  const branches = useAppSelector((s) => s.user.branches);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);

  const isOwner = profile?.role === "owner";
  const canApprove =
    isOwner || Boolean(profile?.permissions?.canApprovePurchases);
  const canManageMedicines =
    isOwner ||
    profile?.permissions?.canCreateMedicines === true ||
    profile?.permissions?.canCreatePurchases !== false;

  useScrollRestoration("purchases");

  const [mode, setMode] = usePreservedState<"list" | "workbench">(
    "purchases:mode",
    "list",
  );
  const [listTab, setListTab] = usePreservedState<
    "invoices" | "returns" | "credits"
  >("purchases:listTab", "invoices");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [page, setPage] = usePreservedState("purchases:page", 1);
  const [search, setSearch] = usePreservedState("purchases:search", "");
  const [statusFilter, setStatusFilter] = usePreservedState(
    "purchases:status",
    "",
  );
  const [pending, startTransition] = useTransition();
  const singleFlight = useSingleFlight();
  const purchaseTxGuard = useTransactionGuard("purchase");
  const ocrAi = useAiProcessing("purchase_ocr");
  const lastOcrFileRef = useRef<File | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);

  const [detail, setDetail] = useState<PurchaseInvoice | null>(null);
  const [rejectTarget, setRejectTarget] = useState<PurchaseInvoice | null>(null);
  const [cancelTarget, setCancelTarget] = useState<PurchaseInvoice | null>(null);
  const [ocrConfidence, setOcrConfidence] = useState<number | null>(null);
  const purchaseScanRef = useRef<HTMLInputElement>(null);

  // Workbench state
  const [branchId, setBranchId] = useState(
    selectedBranchId || branches[0]?._id || "",
  );
  const [supplierId, setSupplierId] = usePreservedState(
    "purchases:draftSupplierId",
    "",
  );
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = usePreservedState(
    "purchases:draftInvoiceNumber",
    "",
  );
  const [invoiceDate, setInvoiceDate] = useState(todayISO());
  const [statedTotalMajor, setStatedTotalMajor] = usePreservedState(
    "purchases:draftStatedTotal",
    "",
  );
  const [source, setSource] = useState<"manual" | "ocr">("manual");
  const [ocrJobId, setOcrJobId] = useState<string | undefined>();
  const [invoiceFileId, setInvoiceFileId] = useState<string | undefined>();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [ocrWarnings, setOcrWarnings] = useState<string[]>([]);
  const [zoom, setZoom] = useState(1);
  const [items, setItems] = usePreservedState<DraftItem[]>(
    "purchases:draftItems",
    () => [emptyItem()],
  );
  const itemsRef = useRef<DraftItem[]>(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  const [scanLoading, setScanLoading] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [lastScannedGs1, setLastScannedGs1] = useState<ParsedBarcodeInfo | null>(
    null,
  );
  const [unknownScan, setUnknownScan] = useState<ScanBarcodeResult | null>(null);
  const [unifiedReview, setUnifiedReview] =
    useState<UnifiedReviewRequest | null>(null);
  const [quickCreateTarget, setQuickCreateTarget] = useState<{
    rowIndex: number;
    initialQuery: string;
  } | null>(null);
  const [draftIdempotencyKey, setDraftIdempotencyKey] = useState(
    makePurchaseIdempotencyKey,
  );

  const purchaseDraftDirty =
    Boolean(supplierId) ||
    Boolean(supplierInvoiceNumber.trim()) ||
    Boolean(statedTotalMajor.trim()) ||
    items.some(
      (it) =>
        Boolean(it.medicineId) ||
        Boolean(it.medicineLabel?.trim()) ||
        Boolean(it.purchasePriceMajor?.trim()) ||
        Boolean(it.sellingPriceMajor?.trim()),
    );

  const purchaseDraft = useAutoSaveDraft({
    formType: "purchase_invoice",
    draftId: editingId ? `edit_${editingId}` : "new",
    branchId: branchId || selectedBranchId || null,
    data: {
      branchId,
      supplierId,
      supplierInvoiceNumber,
      invoiceDate,
      statedTotalMajor,
      source,
      ocrJobId,
      invoiceFileId,
      items,
    },
    isDirty: purchaseDraftDirty,
    enabled: mode === "workbench",
    schemaVersion: 1,
    onRestore: (saved) => {
      if (saved.branchId) setBranchId(saved.branchId);
      if (typeof saved.supplierId === "string") setSupplierId(saved.supplierId);
      if (typeof saved.supplierInvoiceNumber === "string")
        setSupplierInvoiceNumber(saved.supplierInvoiceNumber);
      if (typeof saved.invoiceDate === "string") setInvoiceDate(saved.invoiceDate);
      if (typeof saved.statedTotalMajor === "string")
        setStatedTotalMajor(saved.statedTotalMajor);
      if (saved.source === "ocr" || saved.source === "manual")
        setSource(saved.source);
      if (saved.ocrJobId !== undefined) setOcrJobId(saved.ocrJobId);
      if (saved.invoiceFileId !== undefined) setInvoiceFileId(saved.invoiceFileId);
      if (Array.isArray(saved.items) && saved.items.length > 0) {
        itemsRef.current = saved.items;
        setItems(saved.items);
      }
    },
  });

  const matchesInitial =
    page === 1 && !search && !statusFilter && !selectedBranchId;

  const purchasesQuery = useCachedQuery<Paginated<PurchaseInvoice>>({
    domain: "purchases:list",
    params: {
      page,
      search: search || undefined,
      status: statusFilter || undefined,
    },
    tags: ["purchases"],
    staleTimeMs: 45_000,
    enabled: mode === "list" && listTab === "invoices",
    initialData: matchesInitial ? initial : undefined,
    initialParamsMatch: matchesInitial,
    fetcher: async () => {
      const res = await getPurchasesAction({
        page,
        limit: 25,
        search: search || undefined,
        status: statusFilter || undefined,
        branchId: selectedBranchId || undefined,
      });
      if (!res.ok) return res;
      return { ok: true, data: res.data.data };
    },
  });

  const data = purchasesQuery.data ?? initial;

  const refresh = (nextPage?: number) => {
    if (nextPage !== undefined && nextPage !== page) {
      setPage(nextPage);
      return;
    }
    void purchasesQuery.refetch({ force: true });
  };

  // Auto-focus barcode scanner immediately whenever Purchase Workbench opens
  useEffect(() => {
    if (mode === "workbench") {
      window.setTimeout(() => purchaseScanRef.current?.focus(), 60);
    }
  }, [mode]);

  const resetWorkbench = () => {
    setEditingId(null);
    setBranchId(selectedBranchId || branches[0]?._id || "");
    setSupplierId("");
    setSupplierInvoiceNumber("");
    setInvoiceDate(todayISO());
    setStatedTotalMajor("");
    setSource("manual");
    setOcrJobId(undefined);
    setInvoiceFileId(undefined);
    setPreviewUrl(null);
    setOcrWarnings([]);
    setOcrConfidence(null);
    setZoom(1);
    setItems([emptyItem()]);
    setLastScannedGs1(null);
    setUnknownScan(null);
    setQuickCreateTarget(null);
    setDraftIdempotencyKey(makePurchaseIdempotencyKey());
  };

  const linkCreatedMedicineToRow = (
    rowIndex: number,
    med: Medicine,
    hints?: PurchaseTransferHints,
    options?: { silent?: boolean },
  ) => {
    if (!med?._id || !isObjectId(med._id)) {
      notify.error(t("app.errorGeneric"));
      return;
    }
    const hintPurchaseMajor = hints?.purchasePriceMajor?.trim() || "";
    const hintSellingMajor = hints?.sellingPriceMajor?.trim() || "";
    const defaultPurchaseMajor =
      med.defaultPurchasePriceMinor && med.defaultPurchasePriceMinor > 0
        ? minorToInput(med.defaultPurchasePriceMinor)
        : "";
    const defaultSellingMajor =
      med.defaultSellingPriceMinor && med.defaultSellingPriceMinor > 0
        ? minorToInput(med.defaultSellingPriceMinor)
        : "";

    setItems((prev) =>
      prev.map((row, idx) => {
        if (idx !== rowIndex) return row;
        return {
          ...row,
          medicineId: med._id,
          medicineLabel: med.brandName,
          brandNameAr: med.brandNameAr,
          manufacturer: med.manufacturer,
          dosageForm: med.dosageForm,
          concentration: med.concentration,
          barcode: med.barcode,
          packageSize: med.packageSize,
          isStripBased: Boolean(med.isStripBased),
          stripsPerPack: med.isStripBased
            ? Math.max(2, med.stripsPerPack ?? 2)
            : 1,
          typedQuery: med.brandName,
          purchasePriceMajor:
            hintPurchaseMajor ||
            row.purchasePriceMajor.trim() ||
            defaultPurchaseMajor,
          sellingPriceMajor:
            hintSellingMajor ||
            row.sellingPriceMajor.trim() ||
            defaultSellingMajor,
          ambiguousMatch: false,
          unrecognized: false,
          rowError: undefined,
        };
      }),
    );
    if (!options?.silent) {
      notify.success(t("purchase.medicineLinked"));
    }
    window.setTimeout(() => purchaseScanRef.current?.focus(), 40);
  };

  const applyScannedMedicineToPurchase = (
    med: Medicine,
    scan: ScanBarcodeResult,
    hints?: PurchaseTransferHints,
    options?: { silent?: boolean },
  ) => {
    if (!med?._id || !isObjectId(med._id)) {
      notify.error(t("app.errorGeneric"));
      return;
    }
    const parsed = scan.parsed;
    // Purchase invoices ALWAYS count complete packages (backend converts packs -> strips on approval)
    const stepQty = med.isStripBased ? 1 : Math.max(1, scan.conversionFactor || 1);
    if (parsed.isGs1 || parsed.warnings.length > 0 || parsed.errors.length > 0) {
      setLastScannedGs1(parsed);
    } else {
      setLastScannedGs1(null);
    }
    if (parsed.isExpired) {
      notify.error(t("scanner.expiredWarning"));
    }

    const isScannerPriced = hints?.pricingSource === "barcode_scan";
    const transferredPurchaseMajor =
      hints?.purchasePriceMajor?.trim() ||
      (med.defaultPurchasePriceMinor && med.defaultPurchasePriceMinor > 0
        ? minorToInput(med.defaultPurchasePriceMinor)
        : "");
    const transferredSellingMajor =
      hints?.sellingPriceMajor?.trim() ||
      (med.defaultSellingPriceMinor && med.defaultSellingPriceMinor > 0
        ? minorToInput(med.defaultSellingPriceMinor)
        : "");
    const transferredScannerState = isScannerPriced
      ? initScannerPricingState({
          sellingPriceMajor: transferredSellingMajor,
          purchasePriceMajor: transferredPurchaseMajor,
          discountInput: hints?.discountInput?.trim() || "",
          discountMode: hints?.discountMode ?? "percent",
          activeInput: hints?.activePricingInput ?? "purchase",
        })
      : null;
    const masterMeta = {
      brandNameAr: med.brandNameAr,
      manufacturer: med.manufacturer,
      dosageForm: med.dosageForm,
      concentration: med.concentration,
      barcode: med.barcode,
      packageSize: med.packageSize,
      isStripBased: Boolean(med.isStripBased),
      stripsPerPack: med.isStripBased ? Math.max(2, med.stripsPerPack ?? 2) : 1,
    };

    const prev = itemsRef.current;
    const incomingBatch = parsed.batchNumber?.trim() || "";
    const incomingExpiry = parsed.expiryDate || "";

    // Increment existing line if same medicine + compatible batch/expiry (also refresh edited master fields!)
    const existingIdx = prev.findIndex((row) => {
      if (row.medicineId !== med._id) return false;
      if (incomingBatch && row.batchNumber !== incomingBatch) return false;
      if (incomingExpiry && row.expiryDate !== incomingExpiry) return false;
      return true;
    });

    let nextItems: DraftItem[];
    let toastMsg: string;

    if (existingIdx >= 0) {
      nextItems = [...prev];
      nextItems[existingIdx] = {
        ...nextItems[existingIdx],
        ...masterMeta,
        medicineLabel: med.brandName,
        typedQuery: med.brandName,
        quantity: nextItems[existingIdx].quantity + stepQty,
        purchasePriceMajor:
          transferredScannerState?.purchasePriceMajor ??
          (transferredPurchaseMajor || nextItems[existingIdx].purchasePriceMajor),
        sellingPriceMajor:
          transferredScannerState?.sellingPriceMajor ??
          (transferredSellingMajor || nextItems[existingIdx].sellingPriceMajor),
        ...(isScannerPriced && transferredScannerState
          ? {
              pricingSource: "barcode_scan" as const,
              pharmacistDiscountInput: transferredScannerState.discountInput,
              pharmacistDiscountMode: transferredScannerState.discountMode,
              pricingInputMode: transferredScannerState.activeInput,
              discountPct: "0",
            }
          : {}),
        rowError: undefined,
      };
      toastMsg = t("scanner.purchaseQtyIncremented");
    } else {
      // Fill the first completely untouched empty row if present (prevents leaving blank starter rows behind)
      const emptyIdx = prev.findIndex(
        (row) =>
          !row.medicineId &&
          !row.typedQuery?.trim() &&
          !row.extractedName?.trim() &&
          !row.purchasePriceMajor.trim(),
      );
      const newLine: DraftItem = {
        medicineId: med._id,
        medicineLabel: med.brandName,
        ...masterMeta,
        typedQuery: med.brandName,
        quantity: stepQty,
        bonusQuantity: 0,
        purchasePriceMajor:
          transferredScannerState?.purchasePriceMajor ?? transferredPurchaseMajor,
        discountPct: "0",
        sellingPriceMajor:
          transferredScannerState?.sellingPriceMajor ?? transferredSellingMajor,
        ...(isScannerPriced && transferredScannerState
          ? {
              pricingSource: "barcode_scan" as const,
              pharmacistDiscountInput: transferredScannerState.discountInput,
              pharmacistDiscountMode: transferredScannerState.discountMode,
              pricingInputMode: transferredScannerState.activeInput,
            }
          : {}),
        batchNumber: incomingBatch || `B-${Date.now().toString().slice(-4)}`,
        expiryDate: incomingExpiry || futureISO(365),
      };
      if (emptyIdx >= 0) {
        nextItems = [...prev];
        nextItems[emptyIdx] = newLine;
      } else {
        nextItems = [...prev, newLine];
      }
      toastMsg = t("scanner.purchaseAdded");
    }

    itemsRef.current = nextItems;
    setItems(nextItems);
    if (!options?.silent) {
      notify.success(toastMsg);
    }
  };

  const handlePurchaseBarcodeScan = async (rawCode: string) => {
    setScanLoading(true);
    try {
      // Unified lookup: checks tenant Medicines + centralized medicine_catalog (eg_drugs.json)
      const res = await scanCatalogBarcodeAction(
        rawCode,
        branchId || undefined,
      );
      if (!res.ok) {
        // Fallback to legacy scan endpoint if catalog route unavailable in tests
        const fallback = await scanMedicineBarcodeAction(
          rawCode,
          branchId || undefined,
        );
        if (!fallback.ok) {
          notify.apiError(res.error);
          return;
        }
        const fb = fallback.data.data;
        if (fb.exists && fb.medicine) {
          applyScannedMedicineToPurchase(fb.medicine, fb);
        } else {
          setUnknownScan(fb);
        }
        return;
      }

      const payload = res.data.data;
      // Open Unified Review Modal for existing tenant medicines, single catalog matches, ambiguous duplicate barcodes, AND unknown barcodes
      setUnifiedReview({
        source: "barcode_scan",
        barcode: payload.barcode ?? payload.parsed?.barcode ?? rawCode.trim(),
        parsed: payload.parsed,
        ambiguous: Boolean(payload.ambiguous ?? payload.isAmbiguous),
        tenantMedicine: payload.tenantMedicine ?? null,
        catalogMatches: payload.catalogMatches ?? [],
        warnings: payload.warnings ?? [],
      });
    } finally {
      setScanLoading(false);
    }
  };

  const handleOcrFile = async (rawFile: File) => {
    const targetBranch = selectedBranchId || branchId || branches[0]?._id;
    if (!targetBranch) {
      notify.error(t("val.selectBranch"));
      return;
    }
    lastOcrFileRef.current = rawFile;
    await singleFlight.run("purchase-ocr-upload", async () => {
      const runId = ocrAi.start();
      if (runId === null) return;
      setOcrLoading(true);
      try {
        const compressed = await compressInvoiceFile(rawFile);
        if (!ocrAi.isCurrentRun(runId)) return;
        const fd = new FormData();
        fd.append("file", compressed);
        fd.append("branchId", targetBranch);
        if (compressed.type.startsWith("image/")) {
          setPreviewUrl(URL.createObjectURL(compressed));
        } else {
          setPreviewUrl(null);
        }
        ocrAi.enterServerPhase(runId);
        const res = await safeAction(() => createOcrJobAction(fd));
        if (!ocrAi.isCurrentRun(runId)) return;
        if (!res.ok) {
          ocrAi.fail(
            runId,
            { status: res.error.status, message: res.error.message },
            t("app.errorGeneric"),
          );
          notify.apiError(res.error);
          return;
        }
        const job = res.data.data;
        ocrAi.complete(runId);
        setEditingId(null);
        setBranchId(targetBranch);
        setMode("workbench");
        setSource("ocr");
        setOcrJobId(job._id);
        const fid =
          typeof job.fileId === "string"
            ? job.fileId
            : job.fileId?._id ?? job.file?._id;
        setInvoiceFileId(fid);
        setOcrWarnings(job.warnings ?? []);
        setOcrConfidence(job.overallConfidence ?? null);
        const h = job.extractedHeader ?? {};
        if (h.matchedSupplierId) setSupplierId(h.matchedSupplierId);
        if (h.supplierInvoiceNumber)
          setSupplierInvoiceNumber(h.supplierInvoiceNumber);
        if (h.invoiceDate) setInvoiceDate(h.invoiceDate);
        if (h.statedTotalMinor)
          setStatedTotalMajor(minorToInput(h.statedTotalMinor));
        if (job.extractedItems?.length) {
          setItems(
            job.extractedItems.map((it) => ({
              medicineId: it.matchedMedicineId || "",
              medicineLabel: it.matchedMedicineName || "",
              extractedName: it.extractedName,
              extractedBarcode: it.barcode ?? null,
              extractedActiveIngredient: it.activeIngredient ?? null,
              extractedStrength: it.strength ?? null,
              extractedDosageForm: it.dosageForm ?? null,
              quantity: it.quantity || 1,
              bonusQuantity: it.bonusQuantity || 0,
              purchasePriceMajor: minorToInput(it.unitPurchasePriceMinor || 0),
              discountPct: ((it.discountValue || 0) / 100).toFixed(2),
              // Only populate sellingPriceMajor if OCR actually returned a positive selling price
              sellingPriceMajor:
                it.sellingPriceMinor && it.sellingPriceMinor > 0
                  ? minorToInput(it.sellingPriceMinor)
                  : "",
              batchNumber:
                it.batchNumber || `OCR-${Date.now().toString().slice(-4)}`,
              expiryDate: it.expiryDate || futureISO(365),
              lowConfidence: it.lowConfidence,
              matchCandidates: it.matchCandidates,
              catalogMatch: it.catalogMatch ?? null,
              catalogMatches: it.catalogMatches ?? [],
              needsReviewConfirm: it.needsReviewConfirm,
              ambiguousMatch: it.ambiguousMatch,
              unrecognized: it.unrecognized,
              duplicateItem: it.duplicateItem,
              isExpired: it.isExpired,
              isNearExpiry: it.isNearExpiry,
            })),
          );
        }
        notify.success(t("purchase.ocrWarning"));
      } catch (err) {
        if (ocrAi.isCurrentRun(runId)) {
          ocrAi.fail(
            runId,
            {
              status: 0,
              message: err instanceof Error ? err.message : t("app.errorGeneric"),
            },
            t("app.errorGeneric"),
          );
        }
      } finally {
        setOcrLoading(false);
      }
    });
  };

  const openEditDraft = (id: string) => {
    startTransition(async () => {
      const res = await getPurchaseAction(id);
      if (!res.ok) return notify.apiError(res.error);
      const inv = res.data.data;
      setEditingId(inv._id);
      setBranchId(inv.branchId?._id ?? branches[0]?._id ?? "");
      setSupplierId(inv.supplierId?._id ?? "");
      setSupplierInvoiceNumber(inv.supplierInvoiceNumber ?? "");
      setInvoiceDate(inv.invoiceDate.slice(0, 10));
      setStatedTotalMajor(
        inv.statedTotalMinor !== undefined
          ? minorToInput(inv.statedTotalMinor)
          : "",
      );
      setSource(inv.source);
      const fid =
        typeof inv.invoiceFileId === "string"
          ? inv.invoiceFileId
          : inv.invoiceFileId?._id;
      setInvoiceFileId(fid);
      setPreviewUrl(
        fid &&
          typeof inv.invoiceFileId === "object" &&
          inv.invoiceFileId?.mimeType?.startsWith("image/")
          ? `/api/files/${fid}`
          : null,
      );
      setOcrWarnings([]);
      setItems(
        (inv.items ?? []).map((it) => {
          const isScannerRow =
            it.pricingSource === "barcode_scan" ||
            it.pharmacistDiscountMinor !== undefined ||
            it.pharmacistDiscountPctBps !== undefined;
          const sellingMajor =
            it.sellingPriceMinor !== undefined && it.sellingPriceMinor > 0
              ? minorToInput(it.sellingPriceMinor)
              : "";
          const purchaseMajor = minorToInput(it.unitPurchasePriceMinor);
          const restoredMode: ScannerDiscountMode =
            it.pharmacistDiscountType === "amount" ? "amount" : "percent";
          const discountInput = isScannerRow
            ? restoredMode === "percent" &&
              it.pharmacistDiscountPctBps !== undefined
              ? formatRate(it.pharmacistDiscountPctBps)
              : minorToInput(
                  it.pharmacistDiscountMinor ??
                    Math.max(
                      0,
                      (it.sellingPriceMinor ?? 0) - it.unitPurchasePriceMinor,
                    ),
                )
            : undefined;
          return {
            medicineId:
              typeof it.medicineId === "string"
                ? it.medicineId
                : it.medicineId._id,
            medicineLabel:
              typeof it.medicineId === "object" ? it.medicineId.brandName : "",
            barcode:
              it.scannedBarcode ||
              (typeof it.medicineId === "object"
                ? it.medicineId.barcode
                : undefined),
            quantity: it.quantity,
            bonusQuantity: it.bonusQuantity,
            purchasePriceMajor: purchaseMajor,
            discountPct: isScannerRow
              ? "0"
              : it.discountType === "percent"
                ? (it.discountValue / 100).toFixed(2)
                : "0",
            sellingPriceMajor: sellingMajor,
            ...(isScannerRow
              ? {
                  pricingSource: "barcode_scan" as const,
                  pharmacistDiscountInput: discountInput,
                  pharmacistDiscountMode: restoredMode,
                  pricingInputMode: "purchase" as const,
                }
              : {}),
            batchNumber: it.batchNumber,
            expiryDate: it.expiryDate.slice(0, 10),
          };
        }),
      );
      setMode("workbench");
    });
  };

  const getRowScannerState = (it: DraftItem): ScannerPricingState => ({
    sellingPriceMajor: it.sellingPriceMajor,
    purchasePriceMajor: it.purchasePriceMajor,
    discountInput: it.pharmacistDiscountInput ?? "",
    discountMode: it.pharmacistDiscountMode ?? "percent",
    activeInput: it.pricingInputMode ?? null,
  });

  const calcTotalMinor = items.reduce((acc, it) => {
    const unitMinor = parseMinor(it.purchasePriceMajor) ?? 0;
    const gross = it.quantity * unitMinor;
    if (it.pricingSource === "barcode_scan") {
      return acc + gross;
    }
    const bps = parseRateBps(it.discountPct) ?? 0;
    const disc = percentOf(gross, bps);
    return acc + (gross - disc);
  }, 0);

  const statedMinor = statedTotalMajor.trim()
    ? (parseMinor(statedTotalMajor) ?? 0)
    : 0;
  const hasDiscrepancy =
    statedMinor > 0 && Math.abs(statedMinor - calcTotalMinor) > 100;

  const onSavePurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    if (quickCreateTarget || unknownScan || unifiedReview) {
      notify.error(t("purchase.finishCreatingMedicine"));
      return;
    }

    let firstInvalidMessage: string | null = null;
    const validatedItems = items.map((it, idx) => {
      const hasValidId = Boolean(it.medicineId) && isObjectId(it.medicineId);
      if (!hasValidId) {
        const label =
          it.typedQuery?.trim() ||
          it.extractedName?.trim() ||
          it.medicineLabel?.trim() ||
          `#${idx + 1}`;
        const msg = t("purchase.invalidMedicineRow", {
          row: idx + 1,
          label,
        });
        if (!firstInvalidMessage) firstInvalidMessage = msg;
        return { ...it, rowError: t("medicine.unlinkedHint") };
      }
      if (it.pricingSource === "barcode_scan") {
        const check = validateScannerPricing(getRowScannerState(it));
        if (!check.valid || !check.resolved) {
          const errKey = getScannerPricingErrorKey(check.errorCode);
          const reason = errKey ? t(errKey) : t("app.errorGeneric");
          if (!firstInvalidMessage) {
            firstInvalidMessage = t("purchase.scannerPricing.rowErrorPrefix", {
              row: idx + 1,
              reason,
            });
          }
          return { ...it, rowError: reason };
        }
      }
      return it.rowError ? { ...it, rowError: undefined } : it;
    });

    if (firstInvalidMessage) {
      setItems(validatedItems);
      notify.error(firstInvalidMessage);
      return;
    }

    const mappedItems = items.map((it) => {
      const lineBarcode =
        it.barcode?.trim() || it.extractedBarcode?.trim() || undefined;
      if (it.pricingSource === "barcode_scan") {
        const resolved = validateScannerPricing(getRowScannerState(it)).resolved!;
        return {
          medicineId: it.medicineId,
          quantity: Number(it.quantity),
          bonusQuantity: Number(it.bonusQuantity) || 0,
          unitPurchasePriceMinor: resolved.unitPurchasePriceMinor,
          discountType: "percent" as const,
          discountValue: 0,
          sellingPriceMinor: resolved.sellingPriceMinor,
          pharmacistDiscountMinor: resolved.pharmacistDiscountMinor,
          pharmacistDiscountType: resolved.pharmacistDiscountType,
          pharmacistDiscountPctBps: resolved.discountPctBps,
          pricingSource: "barcode_scan" as const,
          ...(lineBarcode ? { scannedBarcode: lineBarcode } : {}),
          batchNumber: it.batchNumber.trim(),
          expiryDate: it.expiryDate,
        };
      }
      const sellingTrim = it.sellingPriceMajor.trim();
      const sellingMinor = sellingTrim ? parseMinor(sellingTrim) : null;
      return {
        medicineId: it.medicineId,
        quantity: Number(it.quantity),
        bonusQuantity: Number(it.bonusQuantity) || 0,
        unitPurchasePriceMinor: parseMinor(it.purchasePriceMajor) ?? 0,
        discountType: "percent" as const,
        discountValue: parseRateBps(it.discountPct) ?? 0,
        // BUG #1 FIXED: omit sellingPriceMinor when blank so branch selling price is preserved
        ...(sellingMinor !== null && sellingMinor > 0
          ? { sellingPriceMinor: sellingMinor }
          : {}),
        ...(lineBarcode ? { scannedBarcode: lineBarcode } : {}),
        batchNumber: it.batchNumber.trim(),
        expiryDate: it.expiryDate,
      };
    });

    void singleFlight.run("save-purchase", () =>
      new Promise<void>((resolve) => {
        startTransition(async () => {
          try {
            const res = await safeAction(() =>
              editingId
                ? updatePurchaseAction(editingId, {
                    supplierId,
                    supplierInvoiceNumber:
                      supplierInvoiceNumber.trim() || undefined,
                    invoiceDate,
                    statedTotalMinor: statedMinor > 0 ? statedMinor : undefined,
                    items: mappedItems,
                  })
                : createPurchaseAction({
                    branchId: branchId || branches[0]?._id || "",
                    supplierId,
                    supplierInvoiceNumber:
                      supplierInvoiceNumber.trim() || undefined,
                    invoiceDate,
                    source,
                    ocrJobId,
                    invoiceFileId,
                    statedTotalMinor: statedMinor > 0 ? statedMinor : undefined,
                    idempotencyKey: draftIdempotencyKey,
                    items: mappedItems,
                  }),
            );

            if (!res.ok) {
              if (!editingId && isConnectivityError(res.error)) {
                purchaseTxGuard.markUnconfirmed(draftIdempotencyKey);
                return;
              }
              return notify.apiError(res.error, { isCriticalMutation: true });
            }
            purchaseTxGuard.clearUnconfirmed();
            purchaseDraft.clearDraftOnSuccess();
            notify.success(t("purchase.savedPending"));
            invalidateAfterMutation("purchase_saved");
            resetWorkbench();
            setMode("list");
            refresh(1);
          } finally {
            resolve();
          }
        });
      }),
    );
  };

  const onApprove = async (p: PurchaseInvoice) => {
    if (singleFlight.isInFlight(`approve:${p._id}`)) return;
    const ok = await confirmDialog({
      title: p.invoiceNumber,
      text: t("purchase.confirmApprove"),
      confirmText: t("purchase.approve"),
      cancelText: t("app.cancel"),
      danger: false,
    });
    if (!ok) return;
    void singleFlight.run(`approve:${p._id}`, () =>
      new Promise<void>((resolve) => {
        startTransition(async () => {
          try {
            const res = await approvePurchaseAction(p._id, {});
            if (!res.ok) return notify.apiError(res.error);
            notify.success(t("purchase.approvedSuccess"));
            invalidateAfterMutation("purchase_approved");
            refresh();
          } finally {
            resolve();
          }
        });
      }),
    );
  };

  const onRejectConfirm = async (reason: string) => {
    if (!rejectTarget) return;
    await singleFlight.run(`reject:${rejectTarget._id}`, async () => {
      const res = await rejectPurchaseAction(rejectTarget._id, reason);
      if (!res.ok) return notify.apiError(res.error);
      notify.success(t("app.updatedSuccess"));
      invalidateAfterMutation("purchase_saved");
      setRejectTarget(null);
      refresh();
    });
  };

  const onCancelConfirm = async (reason: string) => {
    if (!cancelTarget) return;
    await singleFlight.run(`cancel:${cancelTarget._id}`, async () => {
      const res = await cancelPurchaseAction(cancelTarget._id, reason);
      if (!res.ok) return notify.apiError(res.error);
      notify.success(t("app.updatedSuccess"));
      invalidateAfterMutation("purchase_saved");
      setCancelTarget(null);
      refresh();
    });
  };

  const openDetail = (id: string) => {
    startTransition(async () => {
      const res = await getPurchaseAction(id);
      if (res.ok) setDetail(res.data.data);
      else notify.apiError(res.error);
    });
  };

  const columns: Column<PurchaseInvoice>[] = [
    {
      key: "invoiceNumber",
      header: t("purchase.invoiceNumber"),
      cell: (p) => (
        <div className="flex items-center gap-1.5">
          <span className="font-mono font-semibold">{p.invoiceNumber}</span>
          {p.source === "ocr" && <StatusBadge value="ocr" />}
        </div>
      ),
    },
    {
      key: "branch",
      header: t("purchase.branch"),
      cell: (p) => p.branchId?.name || "—",
    },
    {
      key: "supplier",
      header: t("purchase.supplier"),
      cell: (p) => p.supplierId?.name || "—",
    },
    {
      key: "invoiceDate",
      header: t("purchase.invoiceDate"),
      cell: (p) => (
        <span className="text-xs">{formatDate(p.invoiceDate, locale)}</span>
      ),
    },
    {
      key: "total",
      header: t("pos.lineTotal"),
      cell: (p) => <Money minor={p.totalMinor} />,
    },
    {
      key: "status",
      header: t("app.status"),
      cell: (p) => <StatusBadge value={p.status} />,
    },
    {
      key: "actions",
      header: t("app.actions"),
      align: "end",
      cell: (p) => {
        const editable = p.status === "draft" || p.status === "pending_review";
        return (
          <div className="flex justify-end gap-1.5">
            <AppButton
              size="sm"
              variant="ghost"
              onClick={() => openDetail(p._id)}
            >
              <FiEye className="size-3.5" />
            </AppButton>
            {editable && (
              <AppButton
                size="sm"
                variant="outline"
                onClick={() => openEditDraft(p._id)}
              >
                <FiEdit2 className="size-3.5" />
              </AppButton>
            )}
            {canApprove && editable && (
              <>
                <AppButton size="sm" onClick={() => onApprove(p)}>
                  <FiCheckCircle className="size-3.5" />
                  {t("purchase.approve")}
                </AppButton>
                <AppButton
                  size="sm"
                  variant="outline"
                  title={t("purchase.rejectInvoice")}
                  onClick={() => setRejectTarget(p)}
                >
                  <FiSlash className="size-3.5 text-amber-600" />
                </AppButton>
              </>
            )}
            {isOwner && p.status !== "cancelled" && (
              <AppButton
                size="sm"
                variant="destructive"
                title={t("purchase.cancelInvoice")}
                onClick={() => setCancelTarget(p)}
              >
                <FiXCircle className="size-3.5" />
              </AppButton>
            )}
          </div>
        );
      },
    },
  ];

  const detailFileId =
    detail && typeof detail.invoiceFileId === "object" && detail.invoiceFileId
      ? detail.invoiceFileId._id
      : typeof detail?.invoiceFileId === "string"
        ? detail.invoiceFileId
        : null;

  return (
    <div className="space-y-3.5 p-3 lg:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {mode === "list" ? (
          <SegmentedTabs
            value={listTab}
            onChange={setListTab}
            options={[
              { value: "invoices", label: t("purchaseReturn.tabInvoices") },
              { value: "returns", label: t("purchaseReturn.tabReturns") },
              { value: "credits", label: t("purchaseReturn.tabCredits") },
            ]}
          />
        ) : (
          <div />
        )}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {mode === "list" ? (
            listTab === "invoices" ? (
              <>
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold hover:bg-muted">
                  <FiCamera className="size-4 text-main-color" />
                  <span>
                    {ocrLoading ? t("app.loading") : t("purchase.methodUpload")}
                  </span>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    capture="environment"
                    className="hidden"
                    disabled={ocrLoading}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleOcrFile(f);
                      e.target.value = "";
                    }}
                  />
                </label>
                <AppButton
                  variant="outline"
                  onClick={() => {
                    resetWorkbench();
                    setMode("workbench");
                  }}
                >
                  <FiMaximize className="size-4" />
                  {t("purchase.methodBarcode")}
                </AppButton>
                <AppButton
                  onClick={() => {
                    resetWorkbench();
                    setMode("workbench");
                  }}
                >
                  <FiPlus className="size-4" />
                  {t("purchase.newManual")}
                </AppButton>
              </>
            ) : null
          ) : (
            <AppButton
              variant="outline"
              onClick={() => {
                resetWorkbench();
                setMode("list");
              }}
            >
              {t("app.cancel")}
            </AppButton>
          )}
        </div>
      </div>

      {mode === "list" ? (
        listTab === "invoices" ? (
          <div className="space-y-4">
            <CachedDataNotice
              isOfflineData={purchasesQuery.isOfflineData}
              isRefreshing={purchasesQuery.isRefreshing}
              onRefresh={() => void purchasesQuery.refetch({ force: true })}
            />
            <DataTable
              columns={columns}
              rows={data.data}
              rowKey={(r) => r._id}
              loading={pending || purchasesQuery.isLoading}
              storageKey="purchases-list"
              toolbar={
                <div className="flex flex-wrap items-center gap-2">
                  <SearchInput
                    value={search}
                    onChange={(v) => {
                      setPage(1);
                      setSearch(v);
                    }}
                    placeholder={t("purchase.invoiceNumber")}
                  />
                  <FilterSelect
                    value={statusFilter}
                    onChange={(v) => {
                      setPage(1);
                      setStatusFilter(v);
                    }}
                    allLabel={t("app.all")}
                    options={[
                      { value: "draft", label: t("status.draft") },
                      {
                        value: "pending_review",
                        label: t("status.pending_review"),
                      },
                      { value: "approved", label: t("status.approved") },
                      { value: "rejected", label: t("status.rejected") },
                      { value: "cancelled", label: t("status.cancelled") },
                    ]}
                  />
                </div>
              }
            />
            <TablePagination meta={data.meta} onPage={setPage} />
          </div>
        ) : (
          <PurchaseReturnsPanel view={listTab} canApprove={canApprove} />
        )
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <DraftRecoveryBanner draft={purchaseDraft} className="flex-1" />
            <DraftStatusBadge status={purchaseDraft.status} />
          </div>
          <div
            className={`grid grid-cols-1 gap-6 ${previewUrl ? "lg:grid-cols-12" : ""}`}
          >
          {previewUrl && (
            <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm lg:col-span-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">
                  {t("purchase.ocrReviewTitle")}
                </h3>
                <div className="flex items-center gap-1">
                  <AppButton
                    size="sm"
                    variant="outline"
                    onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
                  >
                    <FiZoomOut className="size-3.5" />
                  </AppButton>
                  <AppButton
                    size="sm"
                    variant="outline"
                    onClick={() => setZoom((z) => Math.min(2.5, z + 0.25))}
                  >
                    <FiZoomIn className="size-3.5" />
                  </AppButton>
                </div>
              </div>
              <div className="max-h-[600px] overflow-auto rounded-xl border border-border p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Scanned invoice"
                  style={{
                    transform: `scale(${zoom})`,
                    transformOrigin: "top start",
                  }}
                  className="max-w-full rounded-lg transition-transform"
                />
              </div>
            </div>
          )}

          <div
            className={`space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm ${
              previewUrl ? "lg:col-span-7" : ""
            }`}
          >
            <div className="flex items-center gap-2 rounded-xl bg-sky-500/15 px-4 py-3 text-xs font-semibold text-sky-800 dark:text-sky-300">
              <FiAlertTriangle className="size-4 shrink-0" />
              <span>{t("purchase.ocrWarning")}</span>
            </div>

            {ocrWarnings.length > 0 && (
              <div className="space-y-1 rounded-xl bg-amber-500/15 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
                {ocrWarnings.map((w, i) => (
                  <div key={i}>• {w}</div>
                ))}
              </div>
            )}

            {ocrConfidence !== null && (
              <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-4 py-2 text-xs">
                <span className="font-semibold text-muted-foreground">
                  {t("purchase.ocrConfidence")}
                </span>
                <span className="num font-bold">
                  {Math.round(ocrConfidence * 100)}%
                </span>
              </div>
            )}

            {/* Barcode Scanner Bar (USB/Bluetooth HID + Camera + GS1 DataMatrix) */}
            <div className="space-y-2 rounded-xl border border-border bg-muted/25 p-3">
              <BarcodeInput
                inputRef={purchaseScanRef}
                autoFocus={mode === "workbench" && source === "manual"}
                onScan={handlePurchaseBarcodeScan}
                onOpenCamera={() => setCameraOpen(true)}
                placeholder={t("scanner.purchaseScanBar")}
                loading={scanLoading}
                enablePartialSearch
                partialSearchBranchId={branchId || undefined}
                partialSearchIncludeCatalog
                globalWedge={
                  mode === "workbench" &&
                  !cameraOpen &&
                  !unknownScan &&
                  !unifiedReview &&
                  !quickCreateTarget
                }
              />
              {lastScannedGs1 && (
                <GS1DataPreview parsed={lastScannedGs1} compact />
              )}
            </div>

            <form onSubmit={onSavePurchase} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <select
                  required
                  disabled={Boolean(editingId)}
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  className="h-10 rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
                >
                  <option value="">{t("purchase.branch")} *</option>
                  {branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <select
                  required
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="h-10 rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
                >
                  <option value="">{t("purchase.supplier")} *</option>
                  {suppliers.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <input
                  value={supplierInvoiceNumber}
                  onChange={(e) => setSupplierInvoiceNumber(e.target.value)}
                  placeholder={t("purchase.supplierInvoiceNumber")}
                  className="h-10 rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
                />
                <input
                  type="date"
                  required
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  className="h-10 rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
                />
              </div>

              {/* Editable Line Items */}
              <div className="space-y-2.5">
                {items.map((it, idx) => (
                  <div
                    key={idx}
                    className={`grid grid-cols-2 items-end gap-2 rounded-xl border p-3 sm:grid-cols-4 lg:grid-cols-12 ${
                      it.rowError
                        ? "border-destructive bg-destructive/5"
                        : it.lowConfidence
                          ? "border-amber-500 bg-amber-500/10"
                          : "border-border bg-muted/20"
                    }`}
                  >
                    <div className="col-span-2 lg:col-span-3">
                      {it.extractedName && (
                        <div className="mb-1 flex flex-wrap items-center gap-1 text-[10px] font-semibold text-muted-foreground">
                          <span>OCR: {it.extractedName}</span>
                          {it.ambiguousMatch && !it.medicineId && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-800 dark:text-amber-300">
                              {t("purchase.ambiguousMatch")}
                            </span>
                          )}
                          {it.unrecognized && !it.medicineId && (
                            <span className="rounded bg-red-500/20 px-1.5 py-0.5 text-red-700 dark:text-red-300">
                              {t("purchase.unrecognizedMed")}
                            </span>
                          )}
                          {canManageMedicines && !it.medicineId && (
                            <button
                              type="button"
                              onClick={() =>
                                setUnifiedReview({
                                  source: "ocr_item",
                                  rowIndex: idx,
                                  barcode: it.extractedBarcode ?? null,
                                  catalogMatches: it.catalogMatches?.length
                                    ? it.catalogMatches
                                    : it.catalogMatch
                                      ? [it.catalogMatch]
                                      : [],
                                  ambiguous:
                                    (it.catalogMatches?.length ?? 0) > 1,
                                  initialName:
                                    it.catalogMatch?.nameEn ||
                                    it.extractedName ||
                                    it.typedQuery ||
                                    "",
                                  initialActiveIngredient:
                                    it.extractedActiveIngredient || "",
                                  initialStrength: it.extractedStrength || "",
                                  initialDosageForm:
                                    it.extractedDosageForm || "",
                                  initialSellingPriceMajor:
                                    it.sellingPriceMajor || "",
                                })
                              }
                              className="cursor-pointer rounded bg-main-color/15 px-2 py-0.5 text-[10px] font-bold text-main-color hover:bg-main-color/25"
                            >
                              {t("catalog.reviewAndConfirm")}
                            </button>
                          )}
                          {it.duplicateItem && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-800 dark:text-amber-300">
                              {t("purchase.duplicateItem")}
                            </span>
                          )}
                          {it.isExpired && (
                            <span className="rounded bg-red-500/20 px-1.5 py-0.5 text-red-700 dark:text-red-300">
                              {t("purchase.expiredItem")}
                            </span>
                          )}
                          {it.isNearExpiry && !it.isExpired && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-800 dark:text-amber-300">
                              {t("purchase.nearExpiryItem")}
                            </span>
                          )}
                        </div>
                      )}
                      {!it.medicineId && !!it.matchCandidates?.length && (
                        <div className="mb-1.5 flex flex-wrap gap-1">
                          {it.matchCandidates.slice(0, 3).map((cand) => (
                            <button
                              key={cand.medicineId}
                              type="button"
                              onClick={() => {
                                const next = [...items];
                                next[idx] = {
                                  ...it,
                                  medicineId: cand.medicineId,
                                  medicineLabel: cand.brandName,
                                  typedQuery: cand.brandName,
                                  ambiguousMatch: false,
                                  unrecognized: false,
                                  rowError: undefined,
                                };
                                setItems(next);
                              }}
                              className="cursor-pointer rounded-md border border-main-color/40 bg-main-color/10 px-1.5 py-0.5 text-[10px] font-semibold text-foreground hover:bg-main-color/20"
                            >
                              {cand.brandName} ({Math.round(cand.score * 100)}%)
                            </button>
                          ))}
                        </div>
                      )}
                      <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                        {t("pos.medicine")} *
                      </label>
                      <MedicinePicker
                        value={it.medicineId}
                        selectedLabel={it.medicineLabel}
                        branchId={branchId}
                        invalid={Boolean(it.rowError)}
                        onQueryChange={(q) => {
                          setItems((prev) =>
                            prev.map((row, rIdx) =>
                              rIdx === idx
                                ? { ...row, typedQuery: q, rowError: undefined }
                                : row,
                            ),
                          );
                        }}
                        onRequestCreate={
                          canManageMedicines
                            ? (q) =>
                                setQuickCreateTarget({
                                  rowIndex: idx,
                                  initialQuery: q,
                                })
                            : undefined
                        }
                        onSelect={(med) => {
                          const nextId =
                            med?._id && isObjectId(med._id) ? med._id : "";
                          setItems((prev) =>
                            prev.map((row, rIdx) => {
                              if (rIdx !== idx) return row;
                              return {
                                ...row,
                                medicineId: nextId,
                                medicineLabel: nextId ? (med?.brandName ?? "") : "",
                                brandNameAr: nextId ? med?.brandNameAr : undefined,
                                manufacturer: nextId ? med?.manufacturer : undefined,
                                dosageForm: nextId ? med?.dosageForm : undefined,
                                concentration: nextId ? med?.concentration : undefined,
                                barcode: nextId
                                  ? med?.barcode || row.barcode
                                  : undefined,
                                packageSize: nextId ? med?.packageSize : undefined,
                                isStripBased: nextId ? Boolean(med?.isStripBased) : false,
                                stripsPerPack:
                                  nextId && med?.isStripBased
                                    ? Math.max(2, med.stripsPerPack ?? 2)
                                    : 1,
                                typedQuery: nextId
                                  ? (med?.brandName ?? "")
                                  : row.typedQuery,
                                purchasePriceMajor:
                                  nextId &&
                                  !row.purchasePriceMajor.trim() &&
                                  med?.defaultPurchasePriceMinor &&
                                  med.defaultPurchasePriceMinor > 0
                                    ? minorToInput(med.defaultPurchasePriceMinor)
                                    : row.purchasePriceMajor,
                                sellingPriceMajor:
                                  nextId &&
                                  !row.sellingPriceMajor.trim() &&
                                  med?.defaultSellingPriceMinor &&
                                  med.defaultSellingPriceMinor > 0
                                    ? minorToInput(med.defaultSellingPriceMinor)
                                    : row.sellingPriceMajor,
                                ambiguousMatch: nextId ? false : row.ambiguousMatch,
                                unrecognized: nextId ? false : row.unrecognized,
                                rowError: undefined,
                              };
                            }),
                          );
                        }}
                      />
                      {it.medicineId && (
                        <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px] text-muted-foreground">
                          {it.brandNameAr && (
                            <span className="rounded bg-muted px-1.5 py-0.5 font-medium text-foreground">
                              {it.brandNameAr}
                            </span>
                          )}
                          {it.dosageForm && (
                            <span className="rounded bg-muted px-1.5 py-0.5">
                              {it.dosageForm}
                            </span>
                          )}
                          {it.concentration && (
                            <span className="rounded bg-muted px-1.5 py-0.5">
                              {it.concentration}
                            </span>
                          )}
                          {it.manufacturer && (
                            <span className="rounded bg-muted px-1.5 py-0.5">
                              {it.manufacturer}
                            </span>
                          )}
                          {it.barcode && (
                            <span
                              className="rounded bg-muted px-1.5 py-0.5 font-mono"
                              dir="ltr"
                            >
                              {it.barcode}
                            </span>
                          )}
                          {it.isStripBased && (it.stripsPerPack ?? 1) >= 2 && (
                            <span className="rounded bg-main-color/15 px-1.5 py-0.5 font-bold text-main-color">
                              {t("packaging.purchaseStripsBadge", {
                                strips: it.stripsPerPack ?? 1,
                                total:
                                  (it.quantity + (it.bonusQuantity || 0)) *
                                  (it.stripsPerPack ?? 1),
                              })}
                            </span>
                          )}
                        </div>
                      )}
                      {it.medicineId && (
                        <input
                          type="text"
                          dir="ltr"
                          maxLength={64}
                          aria-label={t("medicine.barcode")}
                          placeholder={t("medicine.barcode")}
                          value={it.barcode ?? ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setItems((prev) =>
                              prev.map((row, rIdx) =>
                                rIdx === idx ? { ...row, barcode: val } : row,
                              ),
                            );
                          }}
                          className="mt-1.5 h-7 w-full rounded-lg border border-input bg-background px-2 font-mono text-[11px] outline-none focus:border-ring"
                        />
                      )}
                      {it.rowError && (
                        <p className="mt-1 text-[11px] font-medium text-destructive">
                          {it.rowError}
                        </p>
                      )}
                    </div>
                    <div className="lg:col-span-1">
                      <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                        {t("pos.qty")}
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={it.quantity}
                        onChange={(e) => {
                          const next = [...items];
                          next[idx] = {
                            ...it,
                            quantity: Math.max(1, Number(e.target.value) || 1),
                          };
                          setItems(next);
                        }}
                        className="num h-9 w-full rounded-xl border border-input bg-background px-2 text-xs"
                      />
                    </div>
                    <div className="lg:col-span-1">
                      <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                        {t("purchase.bonusQty")}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={it.bonusQuantity}
                        onChange={(e) => {
                          const next = [...items];
                          next[idx] = {
                            ...it,
                            bonusQuantity: Math.max(
                              0,
                              Number(e.target.value) || 0,
                            ),
                          };
                          setItems(next);
                        }}
                        className="num h-9 w-full rounded-xl border border-input bg-background px-2 text-xs"
                      />
                    </div>
                    {it.pricingSource === "barcode_scan" ? (
                      (() => {
                        const rowPricing = getRowScannerState(it);
                        const { discountAmountLabel, discountPctLabel } =
                          getScannerPricingReadOnlySummary(rowPricing);
                        const isPurManual =
                          rowPricing.activeInput === "purchase";
                        const isDiscManual =
                          rowPricing.activeInput === "discount";
                        const isPctMode =
                          rowPricing.discountMode === "percent";
                        const applyRowPricing = (
                          nextPricing: ScannerPricingState,
                        ) => {
                          setItems((prev) =>
                            prev.map((row, rIdx) =>
                              rIdx === idx
                                ? {
                                    ...row,
                                    sellingPriceMajor:
                                      nextPricing.sellingPriceMajor,
                                    purchasePriceMajor:
                                      nextPricing.purchasePriceMajor,
                                    pharmacistDiscountInput:
                                      nextPricing.discountInput,
                                    pharmacistDiscountMode:
                                      nextPricing.discountMode,
                                    pricingInputMode: nextPricing.activeInput,
                                    discountPct: "0",
                                    rowError: undefined,
                                  }
                                : row,
                            ),
                          );
                        };
                        return (
                          <div className="col-span-2 grid grid-cols-1 gap-2 sm:col-span-4 sm:grid-cols-3 lg:col-span-4">
                            <div>
                              <label className="mb-1 block truncate text-[11px] font-semibold text-muted-foreground">
                                {t("purchase.scannerPricing.sellingPriceRequired")}{" "}
                                *
                              </label>
                              <input
                                type="text"
                                dir="ltr"
                                inputMode="decimal"
                                data-testid={`row-${idx}-scanner-selling`}
                                placeholder="0.00"
                                value={it.sellingPriceMajor}
                                onChange={(e) =>
                                  applyRowPricing(
                                    updateScannerSellingPrice(
                                      rowPricing,
                                      e.target.value,
                                    ),
                                  )
                                }
                                className="num h-9 w-full rounded-xl border border-input bg-background px-2 text-xs"
                              />
                            </div>
                            <div>
                              <label className="mb-1 flex items-center justify-between gap-1 text-[11px] font-semibold text-muted-foreground">
                                <span className="truncate">
                                  {t("purchase.purchasePrice")}
                                </span>
                                {isPurManual ? (
                                  <span className="shrink-0 rounded bg-main-color/15 px-1 text-[9px] font-bold text-main-color">
                                    {t("purchase.scannerPricing.enteredBadge")}
                                  </span>
                                ) : isDiscManual ? (
                                  <span className="shrink-0 rounded bg-muted px-1 text-[9px] font-semibold">
                                    {t("purchase.scannerPricing.autoBadge")}
                                  </span>
                                ) : null}
                              </label>
                              <input
                                type="text"
                                dir="ltr"
                                inputMode="decimal"
                                data-testid={`row-${idx}-scanner-purchase`}
                                placeholder="0.00"
                                value={it.purchasePriceMajor}
                                onChange={(e) =>
                                  applyRowPricing(
                                    updateScannerPurchasePrice(
                                      rowPricing,
                                      e.target.value,
                                    ),
                                  )
                                }
                                className={`num h-9 w-full rounded-xl border px-2 text-xs ${
                                  isDiscManual
                                    ? "border-dashed border-main-color/40 bg-muted/40"
                                    : isPurManual
                                      ? "border-main-color bg-background"
                                      : "border-input bg-background"
                                }`}
                              />
                            </div>
                            <div>
                              <div className="mb-1 flex items-center justify-between gap-1 text-[11px] font-semibold text-muted-foreground">
                                <div className="inline-flex rounded border border-border bg-background p-0.5 text-[9px] font-bold">
                                  <button
                                    type="button"
                                    data-testid={`row-${idx}-scanner-mode-percent`}
                                    aria-pressed={isPctMode}
                                    onClick={() =>
                                      applyRowPricing(
                                        updateScannerDiscountMode(
                                          rowPricing,
                                          "percent",
                                        ),
                                      )
                                    }
                                    className={`cursor-pointer rounded px-1 ${
                                      isPctMode
                                        ? "bg-main-color text-white"
                                        : "text-muted-foreground hover:text-foreground"
                                    }`}
                                  >
                                    %
                                  </button>
                                  <button
                                    type="button"
                                    data-testid={`row-${idx}-scanner-mode-amount`}
                                    aria-pressed={!isPctMode}
                                    onClick={() =>
                                      applyRowPricing(
                                        updateScannerDiscountMode(
                                          rowPricing,
                                          "amount",
                                        ),
                                      )
                                    }
                                    className={`cursor-pointer rounded px-1 ${
                                      !isPctMode
                                        ? "bg-main-color text-white"
                                        : "text-muted-foreground hover:text-foreground"
                                    }`}
                                  >
                                    EGP
                                  </button>
                                </div>
                                <span
                                  data-testid={`row-${idx}-scanner-discount-secondary`}
                                  className="num shrink-0 truncate rounded bg-main-color/10 px-1 text-[9px] font-bold text-main-color"
                                  title={
                                    isPctMode
                                      ? t("purchase.scannerPricing.discountAmountReadOnly")
                                      : t("purchase.scannerPricing.discountPctReadOnly")
                                  }
                                >
                                  {isPctMode
                                    ? discountAmountLabel
                                    : discountPctLabel}
                                </span>
                              </div>
                              <input
                                type="text"
                                dir="ltr"
                                inputMode="decimal"
                                data-testid={`row-${idx}-scanner-discount`}
                                placeholder={isPctMode ? "0.00%" : "0.00"}
                                value={it.pharmacistDiscountInput ?? ""}
                                onChange={(e) =>
                                  applyRowPricing(
                                    updateScannerDiscountInput(
                                      rowPricing,
                                      e.target.value,
                                    ),
                                  )
                                }
                                className={`num h-9 w-full rounded-xl border px-2 text-xs ${
                                  isPurManual
                                    ? "border-dashed border-main-color/40 bg-muted/40"
                                    : isDiscManual
                                      ? "border-main-color bg-background"
                                      : "border-input bg-background"
                                }`}
                              />
                            </div>
                          </div>
                        );
                      })()
                    ) : (
                      <>
                        <div className="lg:col-span-2">
                          <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                            {t("purchase.purchasePrice")}
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            inputMode="decimal"
                            required
                            placeholder="0.00"
                            value={it.purchasePriceMajor}
                            onChange={(e) => {
                              const next = [...items];
                              next[idx] = {
                                ...it,
                                purchasePriceMajor: e.target.value,
                              };
                              setItems(next);
                            }}
                            className="num h-9 w-full rounded-xl border border-input bg-background px-2 text-xs"
                          />
                        </div>
                        <div className="lg:col-span-1">
                          <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                            {t("purchase.discountPct")}
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            inputMode="decimal"
                            value={it.discountPct}
                            onChange={(e) => {
                              const next = [...items];
                              next[idx] = { ...it, discountPct: e.target.value };
                              setItems(next);
                            }}
                            className="num h-9 w-full rounded-xl border border-input bg-background px-2 text-xs"
                          />
                        </div>
                        <div className="lg:col-span-1">
                          <label
                            className="mb-1 block truncate text-[11px] font-semibold text-muted-foreground"
                            title={t("purchase.sellingPriceHint")}
                          >
                            {t("purchase.sellingPrice")}
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            inputMode="decimal"
                            placeholder="—"
                            value={it.sellingPriceMajor}
                            onChange={(e) => {
                              const next = [...items];
                              next[idx] = {
                                ...it,
                                sellingPriceMajor: e.target.value,
                              };
                              setItems(next);
                            }}
                            className="num h-9 w-full rounded-xl border border-input bg-background px-2 text-xs"
                          />
                        </div>
                      </>
                    )}
                    <div className="lg:col-span-1">
                      <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                        {t("purchase.batchNumber")}
                      </label>
                      <input
                        required
                        value={it.batchNumber}
                        onChange={(e) => {
                          const next = [...items];
                          next[idx] = { ...it, batchNumber: e.target.value };
                          setItems(next);
                        }}
                        className="h-9 w-full rounded-xl border border-input bg-background px-2 font-mono text-xs"
                      />
                    </div>
                    <div className="col-span-2 flex items-end gap-1 lg:col-span-2">
                      <div className="min-w-0 flex-1">
                        <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                          {t("purchase.expiryDate")}
                        </label>
                        <input
                          type="date"
                          required
                          value={it.expiryDate}
                          onChange={(e) => {
                            const next = [...items];
                            next[idx] = { ...it, expiryDate: e.target.value };
                            setItems(next);
                          }}
                          className="h-9 w-full rounded-xl border border-input bg-background px-2 text-xs"
                        />
                      </div>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setItems(items.filter((_, i) => i !== idx))
                          }
                          className="mb-1 cursor-pointer rounded-lg p-1.5 text-destructive hover:bg-destructive/10"
                        >
                          <FiTrash2 className="size-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                <AppButton
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setItems([...items, emptyItem()])}
                >
                  <FiPlus className="size-3.5" />
                  {t("purchase.addLine")}
                </AppButton>
              </div>

              {/* Totals & Discrepancy Comparison */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
                <div className="flex flex-wrap items-center gap-4">
                  <div>
                    <label className="mb-1 block text-[11px] text-muted-foreground">
                      {t("purchase.statedTotal")}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      inputMode="decimal"
                      placeholder="0.00"
                      value={statedTotalMajor}
                      onChange={(e) => setStatedTotalMajor(e.target.value)}
                      className="num h-9 w-36 rounded-xl border border-input bg-background px-3 text-sm"
                    />
                  </div>
                  <div>
                    <div className="text-[11px] text-muted-foreground">
                      {t("purchase.calculatedTotal")}
                    </div>
                    <Money minor={calcTotalMinor} className="text-lg font-extrabold" />
                  </div>
                </div>

                {hasDiscrepancy && (
                  <StatusBadge
                    value="critical"
                    label={t("purchase.discrepancyAlert")}
                  />
                )}

                <AppButton
                  type="submit"
                  loading={pending}
                  disabled={purchaseTxGuard.isUnconfirmed}
                >
                  {t("app.save")}
                </AppButton>
              </div>
              {purchaseTxGuard.isUnconfirmed && (
                <UnconfirmedTransactionAlert
                  verifying={purchaseTxGuard.verifying}
                  onVerify={() =>
                    void purchaseTxGuard.verify({
                      onAlreadyCompleted: () => {
                        invalidateAfterMutation("purchase_saved");
                        resetWorkbench();
                        setMode("list");
                        refresh(1);
                      },
                    })
                  }
                  onDismiss={purchaseTxGuard.clearUnconfirmed}
                />
              )}
            </form>
          </div>
        </div>
        </div>
      )}

      {/* Detail Modal */}
      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={`${t("purchase.details")} — ${detail?.invoiceNumber ?? ""}`}
        size="lg"
      >
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 p-3 text-xs">
              <div>
                <div className="font-bold">
                  {detail.supplierId?.name} · {detail.branchId?.name}
                </div>
                <div className="text-muted-foreground">
                  {formatDate(detail.invoiceDate, locale)}
                  {detail.supplierInvoiceNumber
                    ? ` · #${detail.supplierInvoiceNumber}`
                    : ""}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {detailFileId && (
                  <a
                    href={`/api/files/${detailFileId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-main-color hover:bg-muted"
                  >
                    <FiExternalLink className="size-3.5" />
                    {t("purchase.viewAttachment")}
                  </a>
                )}
                <a
                  href={`/api/purchases/${detail._id}/pdf?lang=${locale}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-main-color hover:bg-muted"
                >
                  <FiExternalLink className="size-3.5" />
                  PDF
                </a>
                <StatusBadge value={detail.status} />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 text-start">{t("pos.medicine")}</th>
                    <th className="py-2 text-center">{t("pos.qty")}</th>
                    <th className="py-2 text-start">
                      {t("purchase.batchNumber")}
                    </th>
                    <th className="py-2 text-start">
                      {t("purchase.expiryDate")}
                    </th>
                    {isOwner && (
                      <th className="py-2 text-start">{t("rank.label")}</th>
                    )}
                    <th className="py-2 text-end">{t("pos.lineTotal")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {detail.items?.map((it) => (
                    <tr key={it._id}>
                      <td className="py-2 font-semibold">
                        {typeof it.medicineId === "object"
                          ? it.medicineId.brandName
                          : "—"}
                      </td>
                      <td className="num py-2 text-center">
                        {it.quantity}
                        {it.bonusQuantity > 0 ? ` +${it.bonusQuantity}` : ""}
                      </td>
                      <td className="py-2 font-mono">{it.batchNumber}</td>
                      <td className="py-2">
                        {formatDate(it.expiryDate, locale)}
                      </td>
                      {isOwner && (
                        <td className="py-2">
                          {it.purchaseDiscountRank ? (
                            <MedicineRankBadge
                              rank={it.purchaseDiscountRank}
                              discountPctBps={it.effectiveDiscountPctBps}
                              showPercent
                              compact
                            />
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                      )}
                      <td className="py-2 text-end">
                        <Money minor={it.lineNetTotalMinor} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-between border-t border-border pt-3 font-bold">
              <span>{t("pos.lineTotal")}</span>
              <Money minor={detail.totalMinor} />
            </div>
          </div>
        )}
      </Modal>

      <ReasonDialog
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        title={`${t("purchase.rejectInvoice")} — ${rejectTarget?.invoiceNumber ?? ""}`}
        label={t("purchase.rejectReason")}
        confirmText={t("purchase.rejectInvoice")}
        onConfirm={onRejectConfirm}
      />

      <ReasonDialog
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        title={`${t("purchase.cancelInvoice")} — ${cancelTarget?.invoiceNumber ?? ""}`}
        label={t("purchase.cancelReason")}
        confirmText={t("purchase.cancelInvoice")}
        onConfirm={onCancelConfirm}
      />

      <CameraScannerDialog
        open={cameraOpen}
        onClose={() => {
          setCameraOpen(false);
          window.setTimeout(() => purchaseScanRef.current?.focus(), 40);
        }}
        onDetect={(code) => void handlePurchaseBarcodeScan(code)}
      />

      <UnknownBarcodeDialog
        open={!!unknownScan}
        onClose={() => {
          setUnknownScan(null);
          window.setTimeout(() => purchaseScanRef.current?.focus(), 40);
        }}
        scanResult={unknownScan}
        branchId={branchId || undefined}
        canManage={canManageMedicines}
        onResolved={(med, scan) =>
          applyScannedMedicineToPurchase(med, scan, undefined, { silent: true })
        }
        onRetryScan={() => setCameraOpen(true)}
        onManualBarcode={(code) => void handlePurchaseBarcodeScan(code)}
      />

      <QuickCreateMedicineModal
        open={!!quickCreateTarget}
        initialQuery={quickCreateTarget?.initialQuery ?? ""}
        onClose={() => {
          setQuickCreateTarget(null);
          window.setTimeout(() => purchaseScanRef.current?.focus(), 40);
        }}
        onCreated={(med) => {
          if (quickCreateTarget) {
            linkCreatedMedicineToRow(quickCreateTarget.rowIndex, med, undefined, {
              silent: true,
            });
          }
        }}
      />

      <UnifiedMedicineReviewModal
        open={!!unifiedReview}
        request={unifiedReview}
        isOwner={isOwner}
        onClose={() => {
          setUnifiedReview(null);
          window.setTimeout(() => purchaseScanRef.current?.focus(), 40);
        }}
        onConfirmed={(med, req, hints) => {
          if (req.source === "ocr_item" && req.rowIndex !== undefined) {
            linkCreatedMedicineToRow(req.rowIndex, med, hints, { silent: true });
          } else {
            applyScannedMedicineToPurchase(
              med,
              {
                exists: true,
                parsed: req.parsed ?? {
                  raw: req.barcode || "",
                  normalized: req.barcode || med.barcode || "",
                  barcode: req.barcode || med.barcode || "",
                  format: "other",
                  isGs1: false,
                  gtin: null,
                  batchNumber: null,
                  expiryDate: null,
                  serialNumber: null,
                  isValidChecksum: null,
                  isExpired: false,
                  warnings: [],
                  errors: [],
                },
                medicine: med,
                barcodeRecord: null,
                packageUnit: med.unitOfMeasurement || "box",
                conversionFactor: 1,
                branchStock: null,
              },
              hints,
              { silent: true },
            );
          }
        }}
      />
      <AIProcessingOverlay
        mode="overlay"
        operationType="purchase_ocr"
        title={t("ai.ocr.title")}
        description={t("ai.ocr.description")}
        state={ocrAi.state}
        stages={ocrAi.stages}
        cancellable
        onCancel={() => {
          ocrAi.cancel();
          setOcrLoading(false);
        }}
        onRetry={() => {
          if (lastOcrFileRef.current)
            void handleOcrFile(lastOcrFileRef.current);
        }}
        onDismiss={() => ocrAi.reset()}
      />
    </div>
  );
}
