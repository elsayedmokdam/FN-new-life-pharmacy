"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import {
  FiAlertTriangle,
  FiCalendar,
  FiCheckCircle,
  FiColumns,
  FiDownload,
  FiEye,
  FiFileText,
  FiImage,
  FiLayers,
  FiMapPin,
  FiMinus,
  FiPlus,
  FiPrinter,
  FiRefreshCw,
  FiTrash2,
  FiUser,
  FiX,
} from "react-icons/fi";
import AppButton from "@/components/shared/app-button/AppButton";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import Money from "@/components/shared/money/Money";
import Modal from "@/components/shared/modal/Modal";
import BarcodeInput from "@/components/shared/barcode-scanner/BarcodeInput";
import CameraScannerDialog from "@/components/shared/barcode-scanner/CameraScannerDialog";
import GS1DataPreview from "@/components/shared/barcode-scanner/GS1DataPreview";
import UnknownBarcodeDialog from "@/components/shared/barcode-scanner/UnknownBarcodeDialog";
import { playScanBeep } from "@/components/shared/barcode-scanner/utils/sound";
import PosImageIdentifyModal from "./PosImageIdentifyModal";
import PosSmartSearchResults from "./PosSmartSearchResults";
import PrescriptionScanModal from "./PrescriptionScanModal";
import FeatureUpgradeNotice from "@/components/shared/feature-gate/FeatureUpgradeNotice";
import DraftRecoveryBanner from "@/components/shared/draft/DraftRecoveryBanner";
import DraftStatusBadge from "@/components/shared/draft/DraftStatusBadge";
import { useAutoSaveDraft } from "@/hooks/useAutoSaveDraft";
import { useSubscriptionFeature } from "@/hooks/useSubscriptionFeature";
import type { ConfirmPrescriptionPayload } from "@/services/types/prescription_interface";
import UnconfirmedTransactionAlert from "@/components/network/UnconfirmedTransactionAlert";
import { useT } from "@/i18n/LocaleProvider";
import { usePharmacyBranding } from "@/hooks/usePharmacyBranding";
import {
  usePreservedState,
  useScrollRestoration,
} from "@/hooks/usePreservedState";
import { useSingleFlight } from "@/hooks/useSingleFlight";
import { useTransactionGuard } from "@/hooks/useTransactionGuard";
import { invalidateAfterMutation } from "@/lib/cacheInvalidation";
import { formatDosageFormLabel } from "@/lib/dosageForm";
import { formatDate, formatDateTime } from "@/lib/format";
import { formatMinor, parseMinor, parseRateBps, percentOf } from "@/lib/money";
import { computeStripPriceMinor, decomposeStockUnits } from "@/lib/packaging";
import { useAppSelector } from "@/redux/store/hooks";
import {
  createCustomerAction,
  getCustomersAction,
} from "@/services/actions/customers.action";
import { lookupMedicinesAction } from "@/services/actions/medicines.action";
import { listAssignableDeliveryPersonnelAction } from "@/services/actions/delivery.action";
import {
  createSaleAction,
  posScanBarcodeAction,
  posSmartSearchAction,
} from "@/services/actions/sales.action";
import { getCurrentShiftAction } from "@/services/actions/shifts.action";
import { notify } from "@/services/utils/helpers/alerts";
import { isConnectivityError } from "@/services/utils/httpError";
import { safeAction } from "@/services/utils/safeAction";
import type { Customer } from "@/services/types/customer_interface";
import type { DeliveryPerson } from "@/services/types/delivery_interface";
import type {
  CustomerType,
  PaymentMethod,
  SaleInvoiceType,
  SaleUnit,
} from "@/services/types/enums";
import type {
  FefoAllocationPreview,
  FefoBatchSummary,
  LookupMedicine,
  ParsedBarcodeInfo,
  ScanBarcodeResult,
} from "@/services/types/medicine_interface";
import type {
  OutOfStockConfirmationIssues,
  OutOfStockShortageItem,
  PosImageCandidate,
  PosSmartSearchPayload,
  PosScanResult,
  SaleInvoice,
  SmartSearchReferenceItem,
} from "@/services/types/sale_interface";
import type { ActiveShift } from "@/services/types/shift_interface";

type PosLayoutMode = "split" | "stacked";

interface PaymentDraftRow {
  paymentMethod: PaymentMethod;
  amountMajor: string;
  referenceNumber: string;
}

const PAYMENT_METHOD_OPTIONS: PaymentMethod[] = [
  "cash",
  "wallet",
  "bank_transfer",
  "visa",
];

const makePosIdempotencyKey = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? `pos-${crypto.randomUUID().slice(0, 32)}`
    : `pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

interface CartLine {
  medicineId: string; // For reference-catalog-only lines, uses `catalog:${catalogRefId}` as unique cart key
  catalogRefId?: string;
  isReferenceCatalogOnly?: boolean;
  customPriceEditable?: boolean;
  customPriceMajor?: string;
  brandName: string;
  dosageForm?: string;
  unitPriceMinor: number; // active saleUnit price (pack or strip)
  packSellingPriceMinor: number;
  stripSellingPriceMinor: number;
  isStripBased: boolean;
  stripsPerPack: number;
  saleUnit: SaleUnit;
  saleQuantity: number;
  availableQuantity: number; // always in base inventory units (strips for strip-based; packs for non-strip)
  quantity: number; // Always in integer base units
  discountMajor: string;
  scannedBarcode?: string;
  packageUnit: string;
  conversionFactor: number;
  fefoPreview?: FefoAllocationPreview[];
  isNearExpiry?: boolean;
  nearestEligibleBatch?: FefoBatchSummary | null;
  eligibleBatches?: FefoBatchSummary[];
}

export default function PosView({
  initialShift,
  initialBranchId,
}: {
  initialShift: ActiveShift | null;
  initialBranchId: string;
}) {
  const { t, locale, dir } = useT();
  const branding = usePharmacyBranding();
  const profile = useAppSelector((s) => s.user.profile);
  const branches = useAppSelector((s) => s.user.branches);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);
  const currency = useAppSelector((s) => s.ui.currency);

  const activeBranchId =
    selectedBranchId || initialBranchId || branches[0]?._id || "";
  const isOwner = profile?.role === "owner";
  const canDiscount =
    isOwner || Boolean(profile?.permissions?.canApplyDiscounts);
  // Layer 1 (Tenant Subscription Entitlement) + Layer 2 (Employee Permission) — strictly independent
  const rxSubAccess = useSubscriptionFeature("aiPrescriptionScanner", {
    requireWrite: true,
  });
  const hasRxPermission =
    isOwner ||
    (profile?.permissions?.canUseAiPrescriptionScanner !== false &&
      profile?.permissions?.canCreateSales !== false);

  useScrollRestoration("pos");

  const [layoutMode, setLayoutMode] = usePreservedState<PosLayoutMode>(
    "pos:layoutMode",
    "split",
  );
  const isStacked = layoutMode === "stacked";

  const [shift, setShift] = useState<ActiveShift | null>(initialShift);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<LookupMedicine[]>([]);
  const [cart, setCart] = usePreservedState<CartLine[]>("pos:cart", []);
  const cartRef = useRef<CartLine[]>(cart);
  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);
  const singleFlight = useSingleFlight();
  const saleTxGuard = useTransactionGuard("sale");
  const draftIdempotencyKeyRef = useRef<string>(makePosIdempotencyKey());
  const [invoiceDiscountType, setInvoiceDiscountType] = usePreservedState<
    "amount" | "percent"
  >("pos:discountType", "amount");
  const [invoiceDiscountMajor, setInvoiceDiscountMajor] = usePreservedState(
    "pos:discountMajor",
    "",
  );
  const [discountReason, setDiscountReason] = usePreservedState(
    "pos:discountReason",
    "",
  );
  const [approverModalOpen, setApproverModalOpen] = useState(false);
  const [approverEmail, setApproverEmail] = useState("");
  const [approverPassword, setApproverPassword] = useState("");
  const [outOfStockModal, setOutOfStockModal] = useState<{
    shortages: OutOfStockShortageItem[];
    stockChanged: boolean;
    pendingApprover?: { email: string; password: string };
  } | null>(null);
  const [shortageCostInputs, setShortageCostInputs] = useState<
    Record<string, string>
  >({});
  const [paymentRows, setPaymentRows] = usePreservedState<PaymentDraftRow[]>(
    "pos:payments",
    [{ paymentMethod: "cash", amountMajor: "", referenceNumber: "" }],
  );
  const [applyCustomerCredit, setApplyCustomerCredit] = usePreservedState(
    "pos:applyCredit",
    false,
  );
  const [transferOverpaymentToCredit, setTransferOverpaymentToCredit] =
    usePreservedState("pos:transferOverpay", false);
  const [allowPartialPayment, setAllowPartialPayment] = usePreservedState(
    "pos:allowPartial",
    false,
  );
  const [notes, setNotes] = usePreservedState("pos:notes", "");
  const [lastReceipt, setLastReceipt] = useState<SaleInvoice | null>(null);
  const [submitting, startSubmit] = useTransition();

  const [scanLoading, setScanLoading] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [imageIdentifyOpen, setImageIdentifyOpen] = useState(false);
  const [prescriptionModalOpen, setPrescriptionModalOpen] = useState(false);
  const [rxUpgradeOpen, setRxUpgradeOpen] = useState(false);
  const [prescriptionScanId, setPrescriptionScanId] = useState<string | null>(
    null,
  );
  const [smartSearchData, setSmartSearchData] =
    useState<PosSmartSearchPayload | null>(null);
  const [smartSearchLoading, setSmartSearchLoading] = useState(false);
  const [includeSimilarSearch, setIncludeSimilarSearch] = useState(false);
  const smartSearchSeqRef = useRef(0);
  const lastSmartQueryKeyRef = useRef("");
  const canCreateMedicines =
    isOwner ||
    Boolean(profile?.permissions?.canCreateMedicines) ||
    profile?.permissions?.canCreatePurchases !== false;
  const [lastGs1, setLastGs1] = useState<ParsedBarcodeInfo | null>(null);
  const [unknownScan, setUnknownScan] = useState<ScanBarcodeResult | null>(
    null,
  );

  // Customer linking state (Sales Invoice -> Customer)
  const [selectedCustomer, setSelectedCustomer] =
    usePreservedState<Customer | null>("pos:customer", null);
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerHits, setCustomerHits] = useState<Customer[]>([]);
  const [quickAddCustOpen, setQuickAddCustOpen] = useState(false);
  const [newCustPhone, setNewCustPhone] = useState("");
  const [newCustName, setNewCustName] = useState("");
  const [newCustType, setNewCustType] = useState<CustomerType>("individual");
  const [newCustAddress, setNewCustAddress] = useState("");
  const [savingCust, setSavingCust] = useState(false);
  const [receiptDetailOpen, setReceiptDetailOpen] = useState(false);
  const [invoiceNow] = useState(() => new Date().toISOString());

  // Delivery sales state
  const [invoiceType, setInvoiceType] = usePreservedState<SaleInvoiceType>(
    "pos:invoiceType",
    "immediate",
  );
  const [deliveryAssigneeId, setDeliveryAssigneeId] = usePreservedState(
    "pos:deliveryAssigneeId",
    "",
  );
  const [deliveryAddress, setDeliveryAddress] = usePreservedState(
    "pos:deliveryAddress",
    "",
  );
  const [deliveryPhone, setDeliveryPhone] = usePreservedState(
    "pos:deliveryPhone",
    "",
  );
  const [deliveryFeeMajor, setDeliveryFeeMajor] = usePreservedState(
    "pos:deliveryFeeMajor",
    "",
  );
  const [deliveryNotes, setDeliveryNotes] = usePreservedState(
    "pos:deliveryNotes",
    "",
  );
  const [dispatchNow, setDispatchNow] = usePreservedState(
    "pos:dispatchNow",
    true,
  );
  const [assignablePersonnel, setAssignablePersonnel] = useState<
    DeliveryPerson[]
  >([]);
  const canCreateDelivery =
    isOwner || profile?.permissions?.canManageDeliveryInvoices !== false;

  const posDraftData = {
    cart,
    selectedCustomer,
    invoiceDiscountType,
    invoiceDiscountMajor,
    discountReason,
    paymentRows,
    applyCustomerCredit,
    transferOverpaymentToCredit,
    allowPartialPayment,
    notes,
    invoiceType,
    deliveryAssigneeId,
    deliveryAddress,
    deliveryPhone,
    deliveryFeeMajor,
    deliveryNotes,
    dispatchNow,
  };
  const posDraftDirty =
    cart.length > 0 ||
    Boolean(selectedCustomer) ||
    Boolean(notes.trim()) ||
    Boolean(deliveryAddress.trim()) ||
    Boolean(deliveryPhone.trim()) ||
    Boolean(invoiceDiscountMajor.trim());

  const posDraft = useAutoSaveDraft({
    formType: "pos_sale",
    draftId: "active",
    branchId: activeBranchId || null,
    data: posDraftData,
    isDirty: posDraftDirty,
    enabled: Boolean(activeBranchId),
    schemaVersion: 1,
    onRestore: (saved) => {
      if (Array.isArray(saved.cart)) {
        cartRef.current = saved.cart;
        setCart(saved.cart);
      }
      if (saved.selectedCustomer !== undefined)
        setSelectedCustomer(saved.selectedCustomer);
      if (saved.invoiceDiscountType)
        setInvoiceDiscountType(saved.invoiceDiscountType);
      if (typeof saved.invoiceDiscountMajor === "string")
        setInvoiceDiscountMajor(saved.invoiceDiscountMajor);
      if (typeof saved.discountReason === "string")
        setDiscountReason(saved.discountReason);
      if (Array.isArray(saved.paymentRows) && saved.paymentRows.length > 0)
        setPaymentRows(saved.paymentRows);
      if (typeof saved.applyCustomerCredit === "boolean")
        setApplyCustomerCredit(saved.applyCustomerCredit);
      if (typeof saved.transferOverpaymentToCredit === "boolean")
        setTransferOverpaymentToCredit(saved.transferOverpaymentToCredit);
      if (typeof saved.allowPartialPayment === "boolean")
        setAllowPartialPayment(saved.allowPartialPayment);
      if (typeof saved.notes === "string") setNotes(saved.notes);
      if (saved.invoiceType) setInvoiceType(saved.invoiceType);
      if (typeof saved.deliveryAssigneeId === "string")
        setDeliveryAssigneeId(saved.deliveryAssigneeId);
      if (typeof saved.deliveryAddress === "string")
        setDeliveryAddress(saved.deliveryAddress);
      if (typeof saved.deliveryPhone === "string")
        setDeliveryPhone(saved.deliveryPhone);
      if (typeof saved.deliveryFeeMajor === "string")
        setDeliveryFeeMajor(saved.deliveryFeeMajor);
      if (typeof saved.deliveryNotes === "string")
        setDeliveryNotes(saved.deliveryNotes);
      if (typeof saved.dispatchNow === "boolean")
        setDispatchNow(saved.dispatchNow);
    },
  });

  const activeBranchName =
    shift?.branch?.name ||
    branches.find((b) => b._id === activeBranchId)?.name ||
    "—";

  const scanRef = useRef<HTMLInputElement>(null);
  const firstBranch = useRef(true);
  // Queue rapid consecutive scans so cart updates stay strictly ordered
  const scanQueueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    scanRef.current?.focus();
  }, []);

  useEffect(() => {
    if (firstBranch.current) {
      firstBranch.current = false;
      return;
    }
    if (!activeBranchId) return;
    getCurrentShiftAction({ branchId: activeBranchId }).then((res) => {
      if (res.ok) setShift(res.data.data);
    });
  }, [activeBranchId]);

  useEffect(() => {
    const q = search.trim();
    if (!activeBranchId || q.length < 2) {
      lastSmartQueryKeyRef.current = "";
      const resetTimer = setTimeout(() => {
        setSmartSearchData(null);
        setSmartSearchLoading(false);
      }, 0);
      return () => clearTimeout(resetTimer);
    }
    const queryKey = `${activeBranchId}::${q.toLowerCase()}::${includeSimilarSearch}`;
    if (queryKey === lastSmartQueryKeyRef.current) return;

    const seq = ++smartSearchSeqRef.current;
    const timer = setTimeout(async () => {
      setSmartSearchLoading(true);
      try {
        const smartRes = await posSmartSearchAction({
          branchId: activeBranchId,
          q,
          limit: 12,
          includeSimilar: includeSimilarSearch,
        });
        if (seq !== smartSearchSeqRef.current) return;
        if (smartRes?.ok && smartRes.data?.data) {
          lastSmartQueryKeyRef.current = queryKey;
          const payload = smartRes.data.data;
          setSmartSearchData(payload);
          setResults([
            ...(payload.exactInBranch ?? []),
            ...(payload.outOfStockInBranch ?? []),
          ] as unknown as LookupMedicine[]);
          return;
        }
        // Safe fallback to legacy lookupMedicinesAction if smart-search is unavailable
        const res = await lookupMedicinesAction({
          branchId: activeBranchId,
          q,
          limit: 12,
        });
        if (seq !== smartSearchSeqRef.current) return;
        if (res.ok) {
          lastSmartQueryKeyRef.current = queryKey;
          setResults(res.data.data);
          setSmartSearchData(null);
        }
      } catch {
        // Ignore aborted/transient search error
      } finally {
        if (seq === smartSearchSeqRef.current) setSmartSearchLoading(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [search, activeBranchId, includeSimilarSearch]);

  useEffect(() => {
    const q = customerSearch.trim();
    if (q.length < 3 || selectedCustomer) return;
    const timer = setTimeout(async () => {
      const res = await getCustomersAction({ search: q, limit: 6 });
      if (res.ok) setCustomerHits(res.data.data.data);
    }, 250);
    return () => clearTimeout(timer);
  }, [customerSearch, selectedCustomer]);

  useEffect(() => {
    if (invoiceType !== "delivery" || !activeBranchId) return;
    listAssignableDeliveryPersonnelAction({ branchId: activeBranchId }).then(
      (res) => {
        if (res.ok) setAssignablePersonnel(res.data.data ?? []);
      },
    );
  }, [invoiceType, activeBranchId]);

  useEffect(() => {
    if (invoiceType !== "delivery" || !selectedCustomer) return;
    if (!deliveryAddress && selectedCustomer.address) {
      setDeliveryAddress(selectedCustomer.address);
    }
    if (!deliveryPhone && selectedCustomer.phone) {
      setDeliveryPhone(selectedCustomer.phone);
    }
  }, [
    invoiceType,
    selectedCustomer,
    deliveryAddress,
    deliveryPhone,
    setDeliveryAddress,
    setDeliveryPhone,
  ]);

  const handleQuickCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustPhone.trim()) return;
    setSavingCust(true);
    try {
      const res = await createCustomerAction({
        phone: newCustPhone.trim(),
        name: newCustName.trim() || undefined,
        customerType: newCustType,
        address: newCustAddress.trim() || undefined,
      });
      if (!res.ok) return notify.apiError(res.error);
      setSelectedCustomer(res.data.data);
      setCustomerSearch("");
      setCustomerHits([]);
      setQuickAddCustOpen(false);
      setNewCustPhone("");
      setNewCustName("");
      setNewCustType("individual");
      setNewCustAddress("");
      invalidateAfterMutation("customer_mutated");
      notify.success(t("app.createdSuccess"));
    } finally {
      setSavingCust(false);
    }
  };

  const addManualLookupToCart = (med: LookupMedicine) => {
    const available = med.availableQuantity ?? 0;
    const isStrip = Boolean(med.isStripBased);
    const stripsPerPack = isStrip ? Math.max(2, med.stripsPerPack ?? 2) : 1;
    const packPrice =
      med.sellingPriceMinor ?? med.defaultSellingPriceMinor ?? 0;
    const stripPrice =
      med.stripSellingPriceMinor ??
      computeStripPriceMinor(
        packPrice,
        stripsPerPack,
        med.defaultStripSellingPriceMinor ?? null,
      );
    const defaultUnit: SaleUnit =
      isStrip && available > 0 && available < stripsPerPack ? "strip" : "pack";
    const stepBase = isStrip && defaultUnit === "pack" ? stripsPerPack : 1;

    const prev = cartRef.current;
    const idx = prev.findIndex((l) => l.medicineId === med._id);
    if (idx >= 0) {
      const line = prev[idx];
      const lineStep =
        line.isStripBased && line.saleUnit === "pack" ? line.stripsPerPack : 1;
      const nextBase = line.quantity + lineStep;
      if (!isOwner && available > 0 && nextBase > available) {
        notify.error(t("pos.maxStockReached"));
      } else if (!isOwner && available <= 0) {
        notify.error(t("pos.maxStockReached"));
      } else {
        const next = [...prev];
        next[idx] = {
          ...line,
          saleQuantity: line.saleQuantity + 1,
          quantity: nextBase,
        };
        cartRef.current = next;
        setCart(next);
      }
    } else if (!isOwner && available <= 0) {
      notify.error(t("pos.maxStockReached"));
    } else {
      const activePrice = defaultUnit === "strip" ? stripPrice : packPrice;
      const nearestBatch =
        med.nearestEligibleBatch ?? med.eligibleBatches?.[0] ?? null;
      const lookupFefo: FefoAllocationPreview[] | undefined = nearestBatch
        ? [
            {
              batchId: nearestBatch._id,
              batchNumber: nearestBatch.batchNumber,
              expiryDate: nearestBatch.expiryDate,
              quantity: Math.min(stepBase, nearestBatch.remainingQuantity),
              remainingAfter: Math.max(
                0,
                nearestBatch.remainingQuantity - stepBase,
              ),
            },
          ]
        : undefined;
      const next: CartLine[] = [
        ...prev,
        {
          medicineId: med._id,
          brandName: med.brandName,
          dosageForm: med.dosageForm,
          unitPriceMinor: activePrice,
          packSellingPriceMinor: packPrice,
          stripSellingPriceMinor: stripPrice,
          isStripBased: isStrip,
          stripsPerPack,
          saleUnit: defaultUnit,
          saleQuantity: 1,
          availableQuantity: available,
          quantity: stepBase,
          discountMajor: "",
          scannedBarcode: med.barcode,
          packageUnit:
            defaultUnit === "strip" ? "strip" : med.unitOfMeasurement || "box",
          conversionFactor: stepBase,
          fefoPreview: lookupFefo,
          isNearExpiry: Boolean(med.isNearExpiry),
          nearestEligibleBatch: nearestBatch,
          eligibleBatches: med.eligibleBatches ?? [],
        },
      ];
      cartRef.current = next;
      setCart(next);
    }
    setSearch("");
    setResults([]);
    scanRef.current?.focus();
  };

  /** Owner-only: add a Reference Medicine Catalog item directly to the active invoice without creating inventory. */
  const addReferenceCatalogToCart = (ref: SmartSearchReferenceItem) => {
    if (!isOwner) return;
    const key = `catalog:${ref.catalogId}`;
    const isStrip = Boolean(ref.isStripBased);
    const stripsPerPack = isStrip ? Math.max(2, ref.stripsPerPack ?? 2) : 1;
    const packPrice = ref.referencePriceMinor ?? 0;
    const stripPrice = computeStripPriceMinor(packPrice, stripsPerPack, null);
    const stepBase = isStrip ? stripsPerPack : 1;

    const prev = cartRef.current;
    const idx = prev.findIndex((l) => l.medicineId === key);
    if (idx >= 0) {
      const line = prev[idx];
      const lineStep =
        line.isStripBased && line.saleUnit === "pack" ? line.stripsPerPack : 1;
      const next = [...prev];
      next[idx] = {
        ...line,
        saleQuantity: line.saleQuantity + 1,
        quantity: line.quantity + lineStep,
      };
      cartRef.current = next;
      setCart(next);
    } else {
      const next: CartLine[] = [
        ...prev,
        {
          medicineId: key,
          catalogRefId: ref.catalogId,
          isReferenceCatalogOnly: true,
          customPriceEditable: packPrice <= 0,
          customPriceMajor: packPrice > 0 ? (packPrice / 100).toFixed(2) : "",
          brandName:
            locale === "ar" && ref.nameAr ? ref.nameAr : ref.nameEn,
          dosageForm: ref.dosageForm || undefined,
          unitPriceMinor: packPrice,
          packSellingPriceMinor: packPrice,
          stripSellingPriceMinor: stripPrice,
          isStripBased: isStrip,
          stripsPerPack,
          saleUnit: "pack",
          saleQuantity: 1,
          availableQuantity: 0,
          quantity: stepBase,
          discountMajor: "",
          scannedBarcode: ref.barcode || undefined,
          packageUnit: "box",
          conversionFactor: stepBase,
        },
      ];
      cartRef.current = next;
      setCart(next);
    }
    setSearch("");
    setResults([]);
    setSmartSearchData(null);
    setIncludeSimilarSearch(false);
    lastSmartQueryKeyRef.current = "";
    scanRef.current?.focus();
  };

  const addImageCandidateToCart = (cand: PosImageCandidate) => {
    const prev = cartRef.current;
    const idx = prev.findIndex((l) => l.medicineId === cand.medicineId);
    if (idx >= 0) {
      const line = prev[idx];
      const lineStep =
        line.isStripBased && line.saleUnit === "pack" ? line.stripsPerPack : 1;
      if (line.quantity + lineStep > cand.availableQuantity) {
        notify.error(t("pos.maxStockReached"));
        scanRef.current?.focus();
        return;
      }
      const next = [...prev];
      next[idx] = {
        ...line,
        saleQuantity: line.saleQuantity + 1,
        quantity: line.quantity + lineStep,
        availableQuantity: cand.availableQuantity,
        fefoPreview: cand.fefoPreview,
      };
      cartRef.current = next;
      setCart(next);
    } else if (cand.availableQuantity <= 0) {
      notify.error(t("scanner.posOutOfStock"));
      scanRef.current?.focus();
      return;
    } else {
      const next: CartLine[] = [
        ...prev,
        {
          medicineId: cand.medicineId,
          brandName: cand.brandName,
          unitPriceMinor: cand.sellingPriceMinor,
          packSellingPriceMinor: cand.sellingPriceMinor,
          stripSellingPriceMinor: cand.sellingPriceMinor,
          isStripBased: false,
          stripsPerPack: 1,
          saleUnit: "pack",
          saleQuantity: 1,
          availableQuantity: cand.availableQuantity,
          quantity: 1,
          discountMajor: "",
          scannedBarcode: cand.barcode,
          packageUnit: cand.unitOfMeasurement || "box",
          conversionFactor: 1,
          fefoPreview: cand.fefoPreview,
        },
      ];
      cartRef.current = next;
      setCart(next);
    }
    playScanBeep("success");
    scanRef.current?.focus();
  };

  const addPrescriptionItemsToCart = (payload: ConfirmPrescriptionPayload) => {
    const next = [...cartRef.current];
    for (const item of payload.posItems) {
      if (item.availableQuantity <= 0) continue;
      const isStrip = Boolean(item.isStripBased);
      const stripsPerPack = isStrip ? Math.max(2, item.stripsPerPack || 2) : 1;
      const saleUnit = isStrip && item.saleUnit === "strip" ? "strip" : "pack";
      const factor = isStrip && saleUnit === "pack" ? stripsPerPack : 1;
      const maxSaleQty = Math.max(
        1,
        Math.floor(item.availableQuantity / factor),
      );
      const desiredSaleQty = Math.min(
        Math.max(1, item.saleQuantity || 1),
        maxSaleQty,
      );
      const packPrice = item.sellingPriceMinor;
      const stripPrice =
        item.stripSellingPriceMinor ??
        computeStripPriceMinor(packPrice, stripsPerPack, null);
      const unitPrice = saleUnit === "strip" ? stripPrice : packPrice;

      const idx = next.findIndex((l) => l.medicineId === item.medicineId);
      if (idx >= 0) {
        const cur = next[idx];
        const curFactor =
          cur.isStripBased && cur.saleUnit === "pack" ? cur.stripsPerPack : 1;
        const maxAllowed = Math.max(
          1,
          Math.floor(item.availableQuantity / curFactor),
        );
        const mergedSaleQty = Math.min(
          cur.saleQuantity + desiredSaleQty,
          maxAllowed,
        );
        next[idx] = {
          ...cur,
          saleQuantity: mergedSaleQty,
          quantity: mergedSaleQty * curFactor,
          availableQuantity: item.availableQuantity,
          isNearExpiry: item.isNearExpiry,
          nearestEligibleBatch: item.nearestEligibleBatch,
          eligibleBatches: item.eligibleBatches,
        };
      } else {
        next.push({
          medicineId: item.medicineId,
          brandName: item.brandName,
          unitPriceMinor: unitPrice,
          packSellingPriceMinor: packPrice,
          stripSellingPriceMinor: stripPrice,
          isStripBased: isStrip,
          stripsPerPack,
          saleUnit,
          saleQuantity: desiredSaleQty,
          availableQuantity: item.availableQuantity,
          quantity: desiredSaleQty * factor,
          discountMajor: "",
          scannedBarcode: item.barcode ?? undefined,
          packageUnit:
            saleUnit === "strip" ? "strip" : item.unitOfMeasurement || "box",
          conversionFactor: factor,
          isNearExpiry: item.isNearExpiry,
          nearestEligibleBatch: item.nearestEligibleBatch,
          eligibleBatches: item.eligibleBatches,
        });
      }
    }
    cartRef.current = next;
    setCart(next);
    setPrescriptionScanId(payload.prescriptionScanId);
    playScanBeep("success");
    scanRef.current?.focus();
  };

  const applyPosScanToCart = useCallback(
    (scan: PosScanResult) => {
      if (!scan.medicine) return;
      const med = scan.medicine;
      const isStrip = Boolean(scan.isStripBased ?? med.isStripBased);
      const stripsPerPack = isStrip
        ? Math.max(2, scan.stripsPerPack ?? med.stripsPerPack ?? 2)
        : 1;
      const available = scan.availableQuantity;
      const packPrice =
        scan.packSellingPriceMinor ??
        scan.packageSellingPriceMinor ??
        scan.unitSellingPriceMinor;
      const stripPrice =
        scan.stripSellingPriceMinor ??
        computeStripPriceMinor(
          packPrice,
          stripsPerPack,
          med.defaultStripSellingPriceMinor ?? null,
        );
      const defaultUnit: SaleUnit = isStrip
        ? scan.defaultSaleUnit === "strip" ||
          (available > 0 && available < stripsPerPack)
          ? "strip"
          : "pack"
        : "pack";
      const step = isStrip
        ? defaultUnit === "pack"
          ? stripsPerPack
          : 1
        : Math.max(1, scan.conversionFactor || 1);
      const unit =
        defaultUnit === "strip"
          ? "strip"
          : scan.packageUnit || med.unitOfMeasurement || "box";
      const activeUnitPrice = isStrip
        ? defaultUnit === "strip"
          ? stripPrice
          : packPrice
        : scan.unitSellingPriceMinor;

      if (scan.parsed.isGs1 || scan.parsed.warnings.length > 0) {
        setLastGs1(scan.parsed);
      } else {
        setLastGs1(null);
      }
      if (scan.parsed.isExpired) {
        notify.error(t("scanner.expiredWarning"));
      }

      const prev = cartRef.current;
      const idx = prev.findIndex((l) => l.medicineId === med._id);
      if (idx >= 0) {
        const line = prev[idx];
        const lineStep =
          line.isStripBased && line.saleUnit === "pack"
            ? line.stripsPerPack
            : line.isStripBased
              ? 1
              : step;
        const nextBase = line.quantity + lineStep;
        if (!isOwner && nextBase > available) {
          playScanBeep("error");
          notify.error(t("pos.maxStockReached"));
        } else {
          const next = [...prev];
          next[idx] = {
            ...line,
            saleQuantity: line.saleQuantity + 1,
            quantity: nextBase,
            availableQuantity: available,
            packSellingPriceMinor: packPrice,
            stripSellingPriceMinor: stripPrice,
            unitPriceMinor:
              line.isStripBased && line.saleUnit === "strip"
                ? stripPrice
                : line.isStripBased
                  ? packPrice
                  : activeUnitPrice,
            scannedBarcode: scan.parsed.barcode,
            fefoPreview: scan.fefoPreview,
          };
          cartRef.current = next;
          setCart(next);
        }
      } else if (!isOwner && available < step) {
        playScanBeep("error");
        notify.error(t("scanner.posInsufficientForPack"));
      } else {
        const next: CartLine[] = [
          ...prev,
          {
            medicineId: med._id,
            brandName: med.brandName,
            dosageForm: med.dosageForm,
            unitPriceMinor: activeUnitPrice,
            packSellingPriceMinor: packPrice,
            stripSellingPriceMinor: stripPrice,
            isStripBased: isStrip,
            stripsPerPack,
            saleUnit: defaultUnit,
            saleQuantity: 1,
            availableQuantity: available,
            quantity: step,
            discountMajor: "",
            scannedBarcode: scan.parsed.barcode,
            packageUnit: unit,
            conversionFactor: step,
            fefoPreview: scan.fefoPreview,
            isNearExpiry: Boolean(scan.isNearExpiry),
            nearestEligibleBatch:
              scan.nearestEligibleBatch ?? scan.eligibleBatches?.[0] ?? null,
            eligibleBatches: scan.eligibleBatches ?? [],
          },
        ];
        cartRef.current = next;
        setCart(next);
      }
      setSearch("");
      setResults([]);
      scanRef.current?.focus();
    },
    [isOwner, setCart, t],
  );

  const processBarcodeScan = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim();
      if (!code || !activeBranchId) return;

      setScanLoading(true);
      try {
        const res = await posScanBarcodeAction({
          barcode: code,
          branchId: activeBranchId,
          requestedPackages: 1,
        });
        if (!res.ok) {
          playScanBeep("error");
          notify.apiError(res.error);
          return;
        }
        const payload = res.data.data;

        if (!payload.exists) {
          if (results.length === 1) {
            addManualLookupToCart(results[0]);
            return;
          }
          playScanBeep("error");
          setUnknownScan({
            exists: false,
            parsed: payload.parsed,
            medicine: null,
            barcodeRecord: null,
            packageUnit: null,
            conversionFactor: 1,
          });
          return;
        }

        if (!payload.posReady) {
          if (
            isOwner &&
            payload.medicine &&
            (payload.reason === "out_of_stock" ||
              payload.reason === "insufficient_stock")
          ) {
            playScanBeep("success");
            applyPosScanToCart(payload);
            return;
          }
          playScanBeep("error");
          if (payload.reason === "expired_only") {
            notify.error(t("scanner.posExpiredOnly"));
          } else if (payload.reason === "out_of_stock") {
            notify.error(t("scanner.posOutOfStock"));
          } else if (payload.reason === "insufficient_stock") {
            notify.error(t("scanner.posInsufficientForPack"));
          } else if (payload.reason === "medicine_archived") {
            notify.error(t("scanner.posArchived"));
          } else {
            notify.error(t("pos.barcodeNotFound"));
          }
          return;
        }

        playScanBeep("success");
        applyPosScanToCart(payload);
      } finally {
        setScanLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeBranchId, applyPosScanToCart, results, t],
  );

  const enqueueScan = useCallback(
    (rawCode: string) => {
      scanQueueRef.current = scanQueueRef.current.then(() =>
        processBarcodeScan(rawCode),
      );
    },
    [processBarcodeScan],
  );

  const updateQty = (medicineId: string, delta: number) => {
    const prev = cartRef.current;
    let errorMsg: string | null = null;
    const next = prev
      .map((line) => {
        if (line.medicineId !== medicineId) return line;
        const nextSaleQty = line.saleQuantity + delta;
        if (nextSaleQty <= 0) {
          return { ...line, saleQuantity: 0, quantity: 0 };
        }
        const factor =
          line.isStripBased && line.saleUnit === "pack"
            ? line.stripsPerPack
            : 1;
        const nextBase = nextSaleQty * factor;
        if (!isOwner && nextBase > line.availableQuantity) {
          errorMsg = t("pos.maxStockReached");
          return line;
        }
        return { ...line, saleQuantity: nextSaleQty, quantity: nextBase };
      })
      .filter((l) => l.quantity > 0);
    if (errorMsg) {
      notify.error(errorMsg);
      return;
    }
    cartRef.current = next;
    setCart(next);
  };

  const setExactSaleQty = (medicineId: string, rawVal: string) => {
    const parsed = parseInt(rawVal, 10);
    if (!Number.isFinite(parsed) || parsed < 1) return;
    const prev = cartRef.current;
    let errorMsg: string | null = null;
    const next = prev.map((line) => {
      if (line.medicineId !== medicineId) return line;
      const factor =
        line.isStripBased && line.saleUnit === "pack" ? line.stripsPerPack : 1;
      if (!isOwner) {
        const maxSaleQty = Math.max(
          1,
          Math.floor(line.availableQuantity / factor),
        );
        if (parsed > maxSaleQty) {
          errorMsg = t("pos.maxStockReached");
          return {
            ...line,
            saleQuantity: maxSaleQty,
            quantity: maxSaleQty * factor,
          };
        }
      }
      return { ...line, saleQuantity: parsed, quantity: parsed * factor };
    });
    cartRef.current = next;
    setCart(next);
    if (errorMsg) {
      notify.error(errorMsg);
    }
  };

  const clearDraftInvoice = () => {
    cartRef.current = [];
    setCart([]);
    draftIdempotencyKeyRef.current = makePosIdempotencyKey();
    saleTxGuard.clearUnconfirmed();
    setSelectedCustomer(null);
    setApplyCustomerCredit(false);
    setTransferOverpaymentToCredit(false);
    setAllowPartialPayment(false);
    setCustomerSearch("");
    setCustomerHits([]);
    setInvoiceDiscountMajor("");
    setDiscountReason("");
    setPaymentRows([
      { paymentMethod: "cash", amountMajor: "", referenceNumber: "" },
    ]);
    setNotes("");
    setPrescriptionScanId(null);
    setInvoiceType("immediate");
    setDeliveryAssigneeId("");
    setDeliveryAddress("");
    setDeliveryPhone("");
    setDeliveryFeeMajor("");
    setDeliveryNotes("");
    setLastGs1(null);
    setSearch("");
    setResults([]);
    scanRef.current?.focus();
  };

  const switchLineSaleUnit = (medicineId: string, nextUnit: SaleUnit) => {
    const prev = cartRef.current;
    let errorMsg: string | null = null;
    const next = prev.map((line) => {
      if (line.medicineId !== medicineId || !line.isStripBased) return line;
      if (line.saleUnit === nextUnit) return line;
      if (nextUnit === "pack") {
        if (!isOwner) {
          const maxPacks = Math.floor(
            line.availableQuantity / line.stripsPerPack,
          );
          if (maxPacks < 1) {
            errorMsg = t("scanner.posInsufficientForPack");
            return line;
          }
          const nextSaleQty = Math.min(Math.max(1, line.saleQuantity), maxPacks);
          return {
            ...line,
            saleUnit: "pack" as const,
            saleQuantity: nextSaleQty,
            quantity: nextSaleQty * line.stripsPerPack,
            unitPriceMinor: line.packSellingPriceMinor,
            packageUnit: "box",
            conversionFactor: line.stripsPerPack,
          };
        }
        const nextSaleQty = Math.max(1, line.saleQuantity);
        return {
          ...line,
          saleUnit: "pack" as const,
          saleQuantity: nextSaleQty,
          quantity: nextSaleQty * line.stripsPerPack,
          unitPriceMinor: line.packSellingPriceMinor,
          packageUnit: "box",
          conversionFactor: line.stripsPerPack,
        };
      }
      const nextSaleQty = isOwner
        ? Math.max(1, line.saleQuantity)
        : Math.min(Math.max(1, line.saleQuantity), line.availableQuantity);
      return {
        ...line,
        saleUnit: "strip" as const,
        saleQuantity: nextSaleQty,
        quantity: nextSaleQty,
        unitPriceMinor: line.stripSellingPriceMinor,
        packageUnit: "strip",
        conversionFactor: 1,
      };
    });
    if (errorMsg) {
      notify.error(errorMsg);
      return;
    }
    cartRef.current = next;
    setCart(next);
  };

  const grossSubtotalMinor = cart.reduce(
    (acc, line) =>
      acc +
      (line.isStripBased
        ? line.unitPriceMinor * line.saleQuantity
        : line.unitPriceMinor * line.quantity),
    0,
  );
  const totalLineDiscountsMinor = cart.reduce(
    (acc, line) =>
      acc +
      (canDiscount ? Math.max(0, parseMinor(line.discountMajor) ?? 0) : 0),
    0,
  );
  const subtotalMinor = Math.max(
    0,
    grossSubtotalMinor - totalLineDiscountsMinor,
  );
  const invDiscValue = canDiscount
    ? invoiceDiscountType === "percent"
      ? Math.max(0, Math.min(10000, parseRateBps(invoiceDiscountMajor) ?? 0))
      : Math.max(0, parseMinor(invoiceDiscountMajor) ?? 0)
    : 0;
  const invDiscMinor = canDiscount
    ? invoiceDiscountType === "percent"
      ? percentOf(subtotalMinor, invDiscValue)
      : invDiscValue
    : 0;
  const totalDiscountMinor = totalLineDiscountsMinor + invDiscMinor;
  const isDelivery = invoiceType === "delivery";
  const deliveryFeeMinor = isDelivery
    ? Math.max(0, parseMinor(deliveryFeeMajor) ?? 0)
    : 0;
  const totalDueMinor = Math.max(
    0,
    subtotalMinor - invDiscMinor + deliveryFeeMinor,
  );

  const customerBalanceMinor = selectedCustomer?.balanceMinor ?? 0;
  const availableCreditMinor = Math.max(0, customerBalanceMinor);
  const creditAppliedMinor =
    !isDelivery && selectedCustomer && applyCustomerCredit
      ? Math.min(totalDueMinor, availableCreditMinor)
      : 0;
  const dueAfterCreditMinor = Math.max(0, totalDueMinor - creditAppliedMinor);

  const parsedPayments = isDelivery
    ? []
    : paymentRows
        .map((r) => ({
          paymentMethod: r.paymentMethod,
          amountMinor: Math.max(0, parseMinor(r.amountMajor) ?? 0),
          referenceNumber: r.referenceNumber.trim() || undefined,
        }))
        .filter((r) => r.amountMinor > 0);

  const totalTenderedMinor = parsedPayments.reduce(
    (sum, p) => sum + p.amountMinor,
    0,
  );
  const cashTenderedMinor = parsedPayments
    .filter((p) => p.paymentMethod === "cash")
    .reduce((sum, p) => sum + p.amountMinor, 0);

  const diffMinor = totalTenderedMinor - dueAfterCreditMinor;
  const unpaidMinor = diffMinor < 0 ? -diffMinor : 0;
  const excessMinor = diffMinor > 0 ? diffMinor : 0;
  const nonCashOverpaymentInvalid =
    !isDelivery &&
    excessMinor > 0 &&
    !transferOverpaymentToCredit &&
    excessMinor > cashTenderedMinor;
  const changeMinor =
    !isDelivery &&
    excessMinor > 0 &&
    !transferOverpaymentToCredit &&
    !nonCashOverpaymentInvalid
      ? excessMinor
      : 0;

  const staffMaxAllowedMinor = isOwner
    ? grossSubtotalMinor
    : percentOf(grossSubtotalMinor, profile?.permissions?.maxDiscountBps ?? 0);
  const needsSupervisorApproval =
    !isOwner &&
    totalDiscountMinor > 0 &&
    (!canDiscount || totalDiscountMinor > staffMaxAllowedMinor);

  const paymentSettledValid = isDelivery
    ? Boolean(deliveryAssigneeId)
    : !nonCashOverpaymentInvalid &&
      (diffMinor >= 0 || (allowPartialPayment && Boolean(selectedCustomer))) &&
      !(transferOverpaymentToCredit && !selectedCustomer);

  const hasMissingRefPrice = cart.some(
    (l) => l.isReferenceCatalogOnly && l.unitPriceMinor <= 0,
  );

  const canCheckout =
    Boolean(shift) &&
    Boolean(activeBranchId) &&
    cart.length > 0 &&
    !hasMissingRefPrice &&
    paymentSettledValid;

  const executeSale = (
    approver?: { email: string; password: string },
    outOfStockConfirm?: {
      allowOutOfStockSale: true;
      confirmedOutOfStockItems: Array<{
        medicineId?: string;
        catalogRefId?: string;
        confirmedShortageBaseQty: number;
        shortageUnitCostMinor?: number;
      }>;
    },
  ) => {
    if (!canCheckout || saleTxGuard.isUnconfirmed) return;
    void singleFlight.run(
      "execute-sale",
      () =>
        new Promise<void>((resolve) => {
          startSubmit(async () => {
            try {
              const idempotencyKey = draftIdempotencyKeyRef.current;

              const res = await safeAction(() =>
                createSaleAction({
                  branchId: activeBranchId,
                  customerId: selectedCustomer?._id,
                  ...(!isDelivery
                    ? {
                        payments: parsedPayments,
                        applyCustomerCredit: Boolean(
                          selectedCustomer && applyCustomerCredit,
                        ),
                        transferOverpaymentToCredit: Boolean(
                          selectedCustomer &&
                          transferOverpaymentToCredit &&
                          excessMinor > 0,
                        ),
                        allowPartialPayment: Boolean(
                          selectedCustomer &&
                          allowPartialPayment &&
                          unpaidMinor > 0,
                        ),
                      }
                    : {}),
                  invoiceType,
                  ...(isDelivery
                    ? {
                        dispatchNow,
                        deliveryAssigneeId,
                        deliveryAddress: deliveryAddress.trim() || undefined,
                        deliveryPhone: deliveryPhone.trim() || undefined,
                        deliveryFeeMinor,
                        deliveryNotes: deliveryNotes.trim() || undefined,
                      }
                    : {}),
                  invoiceDiscountMinor: invDiscMinor,
                  invoiceDiscountType,
                  invoiceDiscountValue: invDiscValue,
                  discountReason: discountReason.trim() || undefined,
                  discountApprover: approver,
                  notes: notes.trim() || undefined,
                  ...(prescriptionScanId ? { prescriptionScanId } : {}),
                  ...(outOfStockConfirm
                    ? {
                        allowOutOfStockSale: true,
                        confirmedOutOfStockItems:
                          outOfStockConfirm.confirmedOutOfStockItems,
                      }
                    : {}),
                  idempotencyKey,
                  items: cart.map((l) => ({
                    ...(l.isReferenceCatalogOnly && l.catalogRefId
                      ? {
                          catalogRefId: l.catalogRefId,
                          customUnitSellingPriceMinor: l.packSellingPriceMinor,
                        }
                      : {
                          medicineId: l.medicineId,
                        }),
                    quantity: l.quantity,
                    ...(l.isStripBased
                      ? { saleUnit: l.saleUnit, saleQuantity: l.saleQuantity }
                      : {}),
                    discountMinor: canDiscount
                      ? Math.max(0, parseMinor(l.discountMajor) ?? 0)
                      : 0,
                    scannedBarcode: l.scannedBarcode,
                    packageUnit: l.packageUnit,
                    conversionFactor: l.conversionFactor,
                  })),
                }),
              );

              if (!res.ok) {
                // Handle Owner-Only Out-of-Stock Confirmation challenge from backend (HTTP 409)
                const rawErrData = res.error.data as
                  | { issues?: OutOfStockConfirmationIssues }
                  | undefined;
                const oosIssues = rawErrData?.issues;
                if (
                  isOwner &&
                  res.error.status === 409 &&
                  oosIssues?.code === "OUT_OF_STOCK_CONFIRMATION_REQUIRED" &&
                  Array.isArray(oosIssues.shortages) &&
                  oosIssues.shortages.length > 0
                ) {
                  setOutOfStockModal({
                    shortages: oosIssues.shortages,
                    stockChanged: Boolean(oosIssues.stockChanged),
                    pendingApprover: approver,
                  });
                  setShortageCostInputs((prev) => {
                    const next: Record<string, string> = {};
                    for (const s of oosIssues.shortages) {
                      if (prev[s.key]) {
                        next[s.key] = prev[s.key];
                      } else if (
                        s.reliableUnitCostMinor &&
                        s.reliableUnitCostMinor > 0
                      ) {
                        next[s.key] = (s.reliableUnitCostMinor / 100).toFixed(2);
                      } else {
                        next[s.key] = "";
                      }
                    }
                    return next;
                  });
                  return;
                }
                if (isConnectivityError(res.error)) {
                  saleTxGuard.markUnconfirmed(idempotencyKey);
                  return;
                }
                return notify.apiError(res.error, { isCriticalMutation: true });
              }
              saleTxGuard.clearUnconfirmed();
              posDraft.clearDraftOnSuccess();
              setOutOfStockModal(null);
              setShortageCostInputs({});
              setLastReceipt(res.data.data);
              cartRef.current = [];
              setCart([]);
              draftIdempotencyKeyRef.current = makePosIdempotencyKey();
              setSelectedCustomer(null);
              setApplyCustomerCredit(false);
              setTransferOverpaymentToCredit(false);
              setAllowPartialPayment(false);
              setCustomerSearch("");
              setCustomerHits([]);
              setInvoiceDiscountMajor("");
              setDiscountReason("");
              setApproverModalOpen(false);
              setApproverEmail("");
              setApproverPassword("");
              setPaymentRows([
                { paymentMethod: "cash", amountMajor: "", referenceNumber: "" },
              ]);
              setNotes("");
              setInvoiceType("immediate");
              setDeliveryAssigneeId("");
              setDeliveryAddress("");
              setDeliveryPhone("");
              setDeliveryFeeMajor("");
              setDeliveryNotes("");
              setLastGs1(null);
              invalidateAfterMutation("sale_created");
              notify.success(
                isDelivery
                  ? t("delivery.saleCreatedSuccess")
                  : t("pos.saleSuccess"),
              );
              scanRef.current?.focus();
            } finally {
              resolve();
            }
          });
        }),
    );
  };

  const handleConfirmOutOfStockSale = (e: React.FormEvent) => {
    e.preventDefault();
    if (!outOfStockModal || !isOwner) return;

    const confirmedItems: Array<{
      medicineId?: string;
      catalogRefId?: string;
      confirmedShortageBaseQty: number;
      shortageUnitCostMinor?: number;
    }> = [];

    for (const s of outOfStockModal.shortages) {
      const enteredMinor = parseMinor(shortageCostInputs[s.key] ?? "");
      if (s.requiresCostInput && (!enteredMinor || enteredMinor <= 0)) {
        notify.error(
          t("pos.outOfStockCostRequired", { name: s.medicineName }),
        );
        return;
      }
      confirmedItems.push({
        ...(s.medicineId ? { medicineId: s.medicineId } : {}),
        ...(s.catalogRefId ? { catalogRefId: s.catalogRefId } : {}),
        confirmedShortageBaseQty: s.shortageBaseQty,
        ...(enteredMinor && enteredMinor > 0
          ? { shortageUnitCostMinor: enteredMinor }
          : {}),
      });
    }

    executeSale(outOfStockModal.pendingApprover, {
      allowOutOfStockSale: true,
      confirmedOutOfStockItems: confirmedItems,
    });
  };

  const handleCompleteSale = () => {
    if (!canCheckout) return;
    if (needsSupervisorApproval) {
      setApproverModalOpen(true);
      return;
    }
    executeSale();
  };

  const printReceipt = () => {
    document.body.classList.add("printing-receipt");
    const cleanup = () => {
      document.body.classList.remove("printing-receipt");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
    setTimeout(cleanup, 1000);
  };

  return (
    <div className="mx-auto max-w-[1680px] space-y-3 p-4 lg:p-3">
      <DraftRecoveryBanner draft={posDraft} />
      {/* A. Sales Invoice Header Card */}
      <div className="rounded-2xl border border-border bg-card p-2 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-foreground">
              {t("pos.title")}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-foreground">
              <FiCalendar className="size-3.5 text-muted-foreground" />
              {formatDateTime(invoiceNow, locale)}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-foreground">
              <FiMapPin className="size-3.5 text-muted-foreground" />
              {activeBranchName}
            </span>
            <StatusBadge
              value={shift ? "open" : "closed"}
              label={
                shift ? t("dashboard.shiftOpen") : t("pos.openShiftRequired")
              }
            />
            <DraftStatusBadge status={posDraft.status} />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Screen Layout Switcher: Option 1 (Split) vs Option 2 (Medicines Top / Invoice Bottom) */}
            <div
              role="group"
              aria-label={t("pos.layoutMode")}
              className="inline-flex items-center gap-1 rounded-xl border border-border bg-muted/50 p-1"
            >
              <button
                type="button"
                onClick={() => setLayoutMode("split")}
                aria-pressed={!isStacked}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  !isStacked
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <FiColumns className="size-3.5" />
                <span>{t("pos.layoutSplit")}</span>
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode("stacked")}
                aria-pressed={isStacked}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  isStacked
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <FiLayers className="size-3.5" />
                <span>{t("pos.layoutStacked")}</span>
              </button>
            </div>

            {(cart.length > 0 || selectedCustomer) && (
              <AppButton
                type="button"
                variant="outline"
                size="sm"
                onClick={clearDraftInvoice}
              >
                <FiRefreshCw className="size-3.5" />
                {t("pos.clearDraft")}
              </AppButton>
            )}
          </div>
        </div>

        {/* Last Completed Invoice Action Strip */}
        {lastReceipt && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2 font-semibold text-emerald-900 dark:text-emerald-200">
              <FiCheckCircle className="size-4 text-emerald-600" />
              <span>{t("pos.saleSuccess")}</span>
              <span className="rounded bg-card px-2 py-0.5 font-mono font-bold text-foreground">
                {lastReceipt.invoiceNumber}
              </span>
              <Money
                minor={lastReceipt.totalMinor}
                className="font-extrabold"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <AppButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setReceiptDetailOpen(true)}
              >
                <FiEye className="size-3.5" />
                {t("pos.viewDetails")}
              </AppButton>
              <AppButton
                type="button"
                variant="outline"
                size="sm"
                onClick={printReceipt}
              >
                <FiPrinter className="size-3.5" />
                {t("app.printReceipt")}
              </AppButton>
              <a
                href={`/api/sales/${lastReceipt._id}/pdf?lang=${locale}&format=a4`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-input bg-background px-2.5 text-xs font-semibold hover:bg-accent"
              >
                <FiDownload className="size-3.5" />
                {t("pdf.a4")}
              </a>
              <a
                href={`/api/sales/${lastReceipt._id}/pdf?lang=${locale}&format=thermal`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-input bg-background px-2.5 text-xs font-semibold hover:bg-accent"
              >
                <FiDownload className="size-3.5" />
                {t("pdf.thermal")}
              </a>
              <AppButton
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setLastReceipt(null);
                  clearDraftInvoice();
                }}
              >
                <FiPlus className="size-3.5" />
                {t("pos.newInvoice")}
              </AppButton>
            </div>
          </div>
        )}
      </div>

      {/* Main Container: Option 1 (Split Grid) vs Option 2 (Medicines Top / Invoice Bottom) */}
      <div
        className={
          isStacked
            ? "flex flex-col space-y-5"
            : "grid grid-cols-1 items-start gap-5 xl:grid-cols-12 xl:gap-6"
        }
      >
        {/* Top / Left: Medicine Search/Scanning + Structured Sales Invoice Items Table */}
        <div
          className={
            isStacked
              ? "min-w-0 space-y-4"
              : "min-w-0 space-y-4 xl:col-span-7 2xl:col-span-8"
          }
        >
          {/* B. Medicine Search & Barcode Scanning Bar */}
          <div className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-[220px] flex-1">
                <BarcodeInput
                  inputRef={scanRef}
                  autoFocus
                  globalWedge={
                    !cameraOpen &&
                    !unknownScan &&
                    !imageIdentifyOpen &&
                    !quickAddCustOpen &&
                    !approverModalOpen &&
                    !outOfStockModal &&
                    !receiptDetailOpen
                  }
                  loading={scanLoading}
                  value={search}
                  onChange={(val) => {
                    setSearch(val);
                    if (val.trim().length < 2) {
                      setResults([]);
                      setSmartSearchData(null);
                      setIncludeSimilarSearch(false);
                      lastSmartQueryKeyRef.current = "";
                    }
                  }}
                  clearOnScan={false}
                  enablePartialSearch
                  partialSearchBranchId={activeBranchId || undefined}
                  onSelectPartialMatch={(match) => {
                    setSearch("");
                    setResults([]);
                    enqueueScan(match.matchedBarcode);
                  }}
                  onScan={enqueueScan}
                  onOpenCamera={() => setCameraOpen(true)}
                  placeholder={t("pos.scanPlaceholder")}
                />
              </div>
              <AppButton
                type="button"
                variant="outline"
                className="h-11"
                onClick={() => setImageIdentifyOpen(true)}
              >
                <FiImage className="size-4 text-main-color" />
                <span className="hidden sm:inline">
                  {t("pos.aiImageSearch")}
                </span>
              </AppButton>
              {hasRxPermission && (
                <AppButton
                  type="button"
                  data-testid="pos-scan-prescription-btn"
                  variant={rxSubAccess.allowed ? "outline" : "ghost"}
                  className="h-11"
                  onClick={() =>
                    rxSubAccess.allowed
                      ? setPrescriptionModalOpen(true)
                      : setRxUpgradeOpen(true)
                  }
                >
                  <FiFileText className="size-4 text-main-color" />
                  <span className="hidden sm:inline">
                    {t("prescription.scanWithAi")}
                  </span>
                </AppButton>
              )}
            </div>

            {lastGs1 && <GS1DataPreview parsed={lastGs1} compact />}

            {search.trim().length >= 2 &&
            (smartSearchData || smartSearchLoading) ? (
              <PosSmartSearchResults
                data={smartSearchData}
                loading={smartSearchLoading}
                includeSimilar={includeSimilarSearch}
                onToggleIncludeSimilar={() =>
                  setIncludeSimilarSearch((v) => !v)
                }
                onSelectSellable={(med) => {
                  addManualLookupToCart(med);
                  setSmartSearchData(null);
                  setIncludeSimilarSearch(false);
                  lastSmartQueryKeyRef.current = "";
                }}
                onSelectReferenceOutOfStock={
                  isOwner ? addReferenceCatalogToCart : undefined
                }
                isOwner={isOwner}
                canCreateMedicine={canCreateMedicines}
                isStacked={isStacked}
              />
            ) : (
              results.length > 0 && (
                <div
                  className={
                    isStacked
                      ? "grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
                      : "grid grid-cols-1 gap-2 sm:grid-cols-2 2xl:grid-cols-3"
                  }
                >
                  {results.map((med) => (
                    <button
                      key={med._id}
                      type="button"
                      onClick={() => addManualLookupToCart(med)}
                      className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 p-3 text-start transition hover:border-main-color hover:bg-muted/50"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="truncate text-sm font-bold">
                          {med.brandName}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {med.barcode ? (
                            <span className="font-mono" dir="ltr">
                              {med.barcode}
                            </span>
                          ) : (
                            med.genericName || "—"
                          )}
                          {med.dosageForm
                            ? ` · ${formatDosageFormLabel(med.dosageForm, t)}`
                            : ""}
                        </div>
                        {med.isNearExpiry && med.nearestEligibleBatch && (
                          <div className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                            <FiAlertTriangle className="size-3 shrink-0" />
                            <span>
                              {t("pos.nearExpiryBadge", {
                                date: formatDate(
                                  med.nearestEligibleBatch.expiryDate,
                                  locale,
                                ),
                                qty: med.nearestEligibleBatch.remainingQuantity,
                              })}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="shrink-0 text-end">
                        <Money
                          minor={
                            med.sellingPriceMinor ??
                            med.defaultSellingPriceMinor
                          }
                          className="block text-sm"
                        />
                        <span className="num text-[11px] text-muted-foreground">
                          {med.isStripBased && (med.stripsPerPack ?? 1) >= 2
                            ? (() => {
                                const bd = decomposeStockUnits(
                                  med.availableQuantity ?? 0,
                                  med.stripsPerPack ?? 1,
                                  true,
                                );
                                return t("packaging.stockShort", {
                                  packs: bd.completePacks,
                                  strips: bd.looseStrips,
                                });
                              })()
                            : `${t("pos.available")}: ${med.availableQuantity ?? 0}`}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )
            )}
          </div>

          {/* C. Structured Sales Invoice Items Table */}
          <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between border-b border-border pb-2.5">
              <div className="flex items-center gap-2 text-sm font-bold">
                <FiFileText className="size-4 text-main-color" />
                <span>{t("pos.invoiceItems")}</span>
                {cart.length > 0 && (
                  <span className="rounded-full bg-main-color/15 px-2 py-0.5 text-[11px] font-bold text-main-color">
                    {t("pos.itemsCount", { count: cart.length })}
                  </span>
                )}
              </div>
              {cart.length > 0 && (
                <div className="text-xs text-muted-foreground">
                  {t("pos.subtotal")}:{" "}
                  <Money
                    minor={grossSubtotalMinor}
                    className="font-bold text-foreground"
                  />
                </div>
              )}
            </div>

            {cart.some((l) => l.isNearExpiry && l.nearestEligibleBatch) && (
              <div
                role="alert"
                data-testid="pos-near-expiry-banner"
                className="mb-3 space-y-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200"
              >
                {cart
                  .filter((l) => l.isNearExpiry && l.nearestEligibleBatch)
                  .map((l) => (
                    <div key={l.medicineId} className="space-y-1">
                      <div className="flex items-start gap-2 font-bold">
                        <FiAlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        <span>
                          {t("pos.nearExpiryAlert", {
                            name: l.brandName,
                            date: formatDate(
                              l.nearestEligibleBatch!.expiryDate,
                              locale,
                            ),
                            qty: l.nearestEligibleBatch!.remainingQuantity,
                          })}
                        </span>
                      </div>
                      {l.eligibleBatches && l.eligibleBatches.length > 1 && (
                        <div className="flex flex-wrap gap-1.5 ps-6 text-[11px] font-normal">
                          <span className="text-muted-foreground">
                            {t("pos.altBatches", {
                              count: l.eligibleBatches.length - 1,
                            })}
                            :
                          </span>
                          {l.eligibleBatches.slice(1, 4).map((b) => (
                            <span
                              key={b._id}
                              className="rounded border border-border bg-background/80 px-1.5 py-0.5 font-mono text-[10px]"
                            >
                              {b.batchNumber} ·{" "}
                              {formatDate(b.expiryDate, locale)} (
                              {b.remainingQuantity})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
              </div>
            )}

            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-center text-sm text-muted-foreground">
                <FiFileText className="size-8 opacity-40" />
                <p>{t("pos.cartEmpty")}</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-start text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs text-muted-foreground">
                      <th className="px-2 py-2.5 text-start">
                        {t("pos.medicine")}
                      </th>
                      <th
                        className={
                          isStacked
                            ? "hidden px-2 py-2.5 text-start lg:table-cell"
                            : "hidden px-2 py-2.5 text-start 2xl:table-cell"
                        }
                      >
                        {t("medicine.barcode")}
                      </th>
                      <th className="hidden px-2 py-2.5 text-start md:table-cell">
                        {t("medicine.dosageForm")}
                      </th>
                      <th className="px-2 py-2.5 text-start">
                        {t("pos.packageStripCol")}
                      </th>
                      <th className="px-2 py-2.5 text-center">
                        {t("pos.qty")}
                      </th>
                      <th className="px-2 py-2.5 text-start">
                        {t("pos.price")}
                      </th>
                      {canDiscount && (
                        <th className="px-2 py-2.5 text-start">
                          {t("pos.discount")}
                        </th>
                      )}
                      <th className="px-2 py-2.5 text-end">
                        {t("pos.lineTotal")}
                      </th>
                      <th className="px-2 py-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {cart.map((line) => {
                      const disc = canDiscount
                        ? (parseMinor(line.discountMajor) ?? 0)
                        : 0;
                      const lineGross = line.isStripBased
                        ? line.unitPriceMinor * line.saleQuantity
                        : line.unitPriceMinor * line.quantity;
                      const lineTotal = Math.max(0, lineGross - disc);
                      const breakdown = decomposeStockUnits(
                        line.availableQuantity,
                        line.stripsPerPack,
                        line.isStripBased,
                      );
                      const remainingBase = Math.max(
                        0,
                        line.availableQuantity - line.quantity,
                      );
                      const remainingAfter = decomposeStockUnits(
                        remainingBase,
                        line.stripsPerPack,
                        line.isStripBased,
                      );
                      const packCount =
                        !line.isStripBased &&
                        line.conversionFactor > 1 &&
                        line.quantity % line.conversionFactor === 0
                          ? line.quantity / line.conversionFactor
                          : null;
                      const formLabel = formatDosageFormLabel(
                        line.dosageForm,
                        t,
                      );

                      return (
                        <tr key={line.medicineId} className="align-top">
                          <td className="px-2 py-3 font-semibold">
                            <div>{line.brandName}</div>
                            {line.quantity > line.availableQuantity && (
                              <div
                                data-testid={`pos-cart-oos-badge-${line.medicineId}`}
                                className="mt-1 inline-flex flex-wrap items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300"
                              >
                                <FiAlertTriangle className="size-3 shrink-0" />
                                <span>
                                  {line.availableQuantity <= 0
                                    ? t("pos.outOfStockBadge")
                                    : t("pos.shortageBadge", {
                                        shortage:
                                          line.quantity - line.availableQuantity,
                                        available: line.availableQuantity,
                                      })}
                                </span>
                                {line.isReferenceCatalogOnly && (
                                  <span className="rounded bg-background/80 px-1 text-[9px]">
                                    {t("pos.matchReferenceOnly")}
                                  </span>
                                )}
                              </div>
                            )}
                            {line.fefoPreview &&
                              line.fefoPreview.length > 0 && (
                                <div className="mt-1 flex flex-wrap gap-1 text-[10px] font-normal text-muted-foreground">
                                  {line.fefoPreview.map((b) => (
                                    <span
                                      key={b.batchId}
                                      className="rounded border border-border bg-muted/40 px-1 py-0.5 font-mono"
                                    >
                                      {b.batchNumber} ·{" "}
                                      {formatDate(b.expiryDate, locale)}
                                    </span>
                                  ))}
                                </div>
                              )}
                            {remainingBase <= 2 && (
                              <div className="mt-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                                {t("pos.stockWarningLow")}
                              </div>
                            )}
                          </td>
                          <td
                            className={
                              isStacked
                                ? "hidden px-2 py-3 font-mono text-xs text-muted-foreground lg:table-cell"
                                : "hidden px-2 py-3 font-mono text-xs text-muted-foreground 2xl:table-cell"
                            }
                            dir="ltr"
                          >
                            <input
                              type="text"
                              dir="ltr"
                              maxLength={64}
                              data-testid={`pos-line-barcode-${line.medicineId}`}
                              aria-label={t("medicine.barcode")}
                              placeholder="—"
                              value={line.scannedBarcode ?? ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                setCart((prev) =>
                                  prev.map((x) =>
                                    x.medicineId === line.medicineId
                                      ? {
                                          ...x,
                                          scannedBarcode: val || undefined,
                                        }
                                      : x,
                                  ),
                                );
                              }}
                              className="h-7 w-32 rounded-lg border border-transparent bg-transparent px-1.5 font-mono text-xs text-foreground outline-none hover:border-border focus:border-ring focus:bg-background"
                            />
                          </td>
                          <td className="hidden px-2 py-3 md:table-cell">
                            {formLabel ? (
                              <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
                                {formLabel}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                —
                              </span>
                            )}
                          </td>
                          <td className="px-2 py-3">
                            <div className="space-y-1">
                              {line.isStripBased ? (
                                <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 text-[10px]">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      switchLineSaleUnit(
                                        line.medicineId,
                                        "pack",
                                      )
                                    }
                                    className={`cursor-pointer rounded-md px-2 py-0.5 font-bold transition ${
                                      line.saleUnit === "pack"
                                        ? "bg-main-color text-white shadow-xs"
                                        : "text-muted-foreground hover:text-foreground"
                                    }`}
                                  >
                                    {t("packaging.packUnit")} (×
                                    {line.stripsPerPack})
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      switchLineSaleUnit(
                                        line.medicineId,
                                        "strip",
                                      )
                                    }
                                    className={`cursor-pointer rounded-md px-2 py-0.5 font-bold transition ${
                                      line.saleUnit === "strip"
                                        ? "bg-main-color text-white shadow-xs"
                                        : "text-muted-foreground hover:text-foreground"
                                    }`}
                                  >
                                    {t("packaging.stripUnit")}
                                  </button>
                                </div>
                              ) : (
                                <span className="inline-block rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                  {line.packageUnit}
                                  {line.conversionFactor > 1
                                    ? ` ×${line.conversionFactor}`
                                    : ""}
                                </span>
                              )}
                              <div className="num text-[11px] font-normal text-muted-foreground">
                                {line.isStripBased ? (
                                  <span>
                                    {t("packaging.stockBreakdown", {
                                      packs: breakdown.completePacks,
                                      strips: breakdown.looseStrips,
                                      total: breakdown.totalBaseUnits,
                                    })}{" "}
                                    →{" "}
                                    <strong className="text-foreground">
                                      {t("packaging.afterSale", {
                                        packs: remainingAfter.completePacks,
                                        strips: remainingAfter.looseStrips,
                                      })}
                                    </strong>
                                  </span>
                                ) : (
                                  <>
                                    {t("pos.available")}:{" "}
                                    {line.availableQuantity}
                                    {packCount !== null
                                      ? ` · ${packCount} ${line.packageUnit} = ${line.quantity} ${t("scanner.baseUnits")}`
                                      : ""}
                                  </>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-2 py-3">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => updateQty(line.medicineId, -1)}
                                className="flex size-7 cursor-pointer items-center justify-center rounded-lg border border-border hover:bg-muted"
                              >
                                <FiMinus className="size-3.5" />
                              </button>
                              <input
                                type="number"
                                min={1}
                                dir="ltr"
                                aria-label={t("pos.qty")}
                                value={
                                  line.isStripBased
                                    ? line.saleQuantity
                                    : line.quantity
                                }
                                onChange={(e) =>
                                  setExactSaleQty(
                                    line.medicineId,
                                    e.target.value,
                                  )
                                }
                                className="num h-7 w-12 rounded-lg border border-input bg-background text-center text-xs font-bold outline-none focus:border-ring"
                              />
                              <button
                                type="button"
                                onClick={() => updateQty(line.medicineId, 1)}
                                className="flex size-7 cursor-pointer items-center justify-center rounded-lg border border-border hover:bg-muted"
                              >
                                <FiPlus className="size-3.5" />
                              </button>
                            </div>
                          </td>
                          <td className="px-2 py-3">
                            {line.isReferenceCatalogOnly &&
                            line.customPriceEditable ? (
                              <input
                                type="text"
                                dir="ltr"
                                inputMode="decimal"
                                placeholder={t("pos.enterSellingPrice")}
                                aria-label={t("pos.price")}
                                value={line.customPriceMajor ?? ""}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  const minor = parseMinor(raw) ?? 0;
                                  const stripMinor = computeStripPriceMinor(
                                    minor,
                                    line.stripsPerPack,
                                    null,
                                  );
                                  setCart((prev) =>
                                    prev.map((x) =>
                                      x.medicineId === line.medicineId
                                        ? {
                                            ...x,
                                            customPriceMajor: raw,
                                            packSellingPriceMinor: minor,
                                            stripSellingPriceMinor: stripMinor,
                                            unitPriceMinor:
                                              x.isStripBased &&
                                              x.saleUnit === "strip"
                                                ? stripMinor
                                                : minor,
                                          }
                                        : x,
                                    ),
                                  );
                                }}
                                className="num h-8 w-24 rounded-lg border border-amber-500 bg-background px-2 text-xs outline-none focus:border-ring"
                              />
                            ) : (
                              <>
                                <Money minor={line.unitPriceMinor} />
                                {line.isStripBased && (
                                  <div className="text-[10px] text-muted-foreground">
                                    /{" "}
                                    {line.saleUnit === "strip"
                                      ? t("packaging.stripUnit")
                                      : t("packaging.packUnit")}
                                  </div>
                                )}
                              </>
                            )}
                          </td>
                          {canDiscount && (
                            <td className="px-2 py-3">
                              <input
                                type="text"
                                dir="ltr"
                                inputMode="decimal"
                                placeholder="0.00"
                                value={line.discountMajor}
                                onChange={(e) =>
                                  setCart((prev) =>
                                    prev.map((x) =>
                                      x.medicineId === line.medicineId
                                        ? {
                                            ...x,
                                            discountMajor: e.target.value,
                                          }
                                        : x,
                                    ),
                                  )
                                }
                                className="num h-8 w-20 rounded-lg border border-input bg-background px-2 text-xs outline-none focus:border-ring"
                              />
                            </td>
                          )}
                          <td className="px-2 py-3 text-end font-bold">
                            <Money minor={lineTotal} />
                          </td>
                          <td className="px-2 py-3 text-end">
                            <button
                              type="button"
                              onClick={() =>
                                setCart((prev) =>
                                  prev.filter(
                                    (x) => x.medicineId !== line.medicineId,
                                  ),
                                )
                              }
                              className="cursor-pointer rounded-lg p-1.5 text-destructive hover:bg-destructive/10"
                            >
                              <FiTrash2 className="size-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Bottom / Right: Invoice Summary & Payment Finalization Panel */}
        <div
          className={
            isStacked
              ? "min-w-0 w-full"
              : "min-w-0 xl:col-span-5 2xl:col-span-4"
          }
        >
          <div
            className={
              isStacked
                ? "space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm"
                : "space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm xl:sticky xl:top-4"
            }
          >
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <span className="text-sm font-bold text-foreground">
                {t("pos.invoiceSummary")}
              </span>
              <StatusBadge
                value={isDelivery ? "pending_delivery" : "info"}
                label={
                  isDelivery
                    ? t("delivery.deliveryModeBadge")
                    : t("payment.manualMultiMethodBadge")
                }
              />
            </div>

            <div
              className={
                isStacked
                  ? "grid grid-cols-1 gap-5 lg:grid-cols-2"
                  : "space-y-4"
              }
            >
              <div className="space-y-4">
                {canCreateDelivery && (
                  <div className="space-y-2 border-b border-border pb-3">
                    <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-muted p-1">
                      <button
                        type="button"
                        onClick={() => setInvoiceType("immediate")}
                        className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                          !isDelivery
                            ? "bg-card text-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {t("delivery.immediateSale")}
                      </button>
                      <button
                        type="button"
                        data-testid="pos-mode-delivery-btn"
                        onClick={() => {
                          setInvoiceType("delivery");
                          setPaymentRows([
                            {
                              paymentMethod: "cash",
                              amountMajor: "",
                              referenceNumber: "",
                            },
                          ]);
                          setApplyCustomerCredit(false);
                          setTransferOverpaymentToCredit(false);
                          setAllowPartialPayment(false);
                        }}
                        className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                          isDelivery
                            ? "bg-main-color text-white shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {t("delivery.deliverySale")}
                      </button>
                    </div>

                    {isDelivery && (
                      <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-2.5 text-xs">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-foreground">
                            {t("delivery.assignee")} *
                          </label>
                          <select
                            value={deliveryAssigneeId}
                            onChange={(e) =>
                              setDeliveryAssigneeId(e.target.value)
                            }
                            className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs outline-none focus:border-ring"
                          >
                            <option value="">
                              {t("delivery.selectAssignee")}
                            </option>
                            {assignablePersonnel.map((p) => (
                              <option key={p._id} value={p._id}>
                                {p.fullName} — {t(`status.${p.type}`)} (
                                {p.phone})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                              {t("delivery.phone")}
                            </label>
                            <input
                              value={deliveryPhone}
                              onChange={(e) => setDeliveryPhone(e.target.value)}
                              placeholder={t("common.phone")}
                              className="h-8 w-full rounded-lg border border-input bg-background px-2 text-xs outline-none"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                              {t("delivery.fee")}
                            </label>
                            <input
                              type="text"
                              dir="ltr"
                              inputMode="decimal"
                              value={deliveryFeeMajor}
                              onChange={(e) =>
                                setDeliveryFeeMajor(e.target.value)
                              }
                              placeholder="0.00"
                              className="num h-8 w-full rounded-lg border border-input bg-background px-2 text-xs outline-none"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                            {t("delivery.address")}
                          </label>
                          <input
                            value={deliveryAddress}
                            onChange={(e) => setDeliveryAddress(e.target.value)}
                            placeholder={t("delivery.addressPlaceholder")}
                            className="h-8 w-full rounded-lg border border-input bg-background px-2 text-xs outline-none"
                          />
                        </div>
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                          <input
                            type="checkbox"
                            checked={dispatchNow}
                            onChange={(e) => setDispatchNow(e.target.checked)}
                            data-testid="pos-dispatch-now-checkbox"
                          />
                          <span>{t("delivery.dispatchNow")}</span>
                        </label>
                        <p className="text-[11px] text-amber-800 dark:text-amber-300">
                          {t("delivery.deferredCollectionHint")}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Customer Selector / Quick Create */}
                <div className="space-y-2 border-b border-border pb-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold">
                      <FiUser className="size-3.5 text-main-color" />
                      {t("customer.selectForSale")}
                    </span>
                    {!selectedCustomer && (
                      <button
                        type="button"
                        onClick={() => {
                          setNewCustPhone(customerSearch.trim());
                          setNewCustType("individual");
                          setQuickAddCustOpen(true);
                        }}
                        className="cursor-pointer text-[11px] font-semibold text-main-color hover:underline"
                      >
                        + {t("customer.quickAdd")}
                      </button>
                    )}
                  </div>

                  {selectedCustomer ? (
                    <div className="space-y-1.5 rounded-xl border border-main-color/40 bg-main-color/10 px-3 py-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 font-bold">
                            {selectedCustomer.customerCode && (
                              <span className="rounded bg-main-color/20 px-1.5 py-0.5 font-mono text-[10px]">
                                #{selectedCustomer.customerCode}
                              </span>
                            )}
                            <span className="truncate">
                              {selectedCustomer.name || selectedCustomer.phone}
                            </span>
                            <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-semibold text-foreground">
                              {t(
                                `customer.type.${selectedCustomer.customerType ?? "individual"}`,
                              )}
                            </span>
                          </div>
                          <div
                            className="font-mono text-[11px] text-muted-foreground"
                            dir="ltr"
                          >
                            {selectedCustomer.phone}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCustomer(null);
                            setApplyCustomerCredit(false);
                            setTransferOverpaymentToCredit(false);
                            setAllowPartialPayment(false);
                          }}
                          aria-label={t("app.close")}
                          className="cursor-pointer rounded p-1 text-muted-foreground hover:bg-muted"
                        >
                          <FiX className="size-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between border-t border-main-color/20 pt-1 text-[11px]">
                        <span className="text-muted-foreground">
                          {t("customer.balance")}:
                        </span>
                        <span
                          className={`num font-bold ${
                            customerBalanceMinor > 0
                              ? "text-emerald-700 dark:text-emerald-300"
                              : customerBalanceMinor < 0
                                ? "text-red-700 dark:text-red-300"
                                : "text-foreground"
                          }`}
                        >
                          {customerBalanceMinor > 0 ? "+" : ""}
                          <Money minor={customerBalanceMinor} />
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="relative">
                      <input
                        type="text"
                        value={customerSearch}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCustomerSearch(val);
                          if (val.trim().length < 3) setCustomerHits([]);
                        }}
                        placeholder={t("customer.searchPlaceholder")}
                        className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
                      />
                      {customerHits.length > 0 && (
                        <div className="absolute z-30 mt-1 max-h-44 w-full overflow-y-auto rounded-xl border border-border bg-popover p-1 shadow-lg">
                          {customerHits.map((c) => (
                            <button
                              key={c._id}
                              type="button"
                              onClick={() => {
                                setSelectedCustomer(c);
                                setCustomerSearch("");
                                setCustomerHits([]);
                              }}
                              className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-start text-xs hover:bg-muted"
                            >
                              <div className="flex min-w-0 items-center gap-1.5">
                                <span className="truncate font-semibold">
                                  {c.name || "—"}
                                </span>
                                <span className="shrink-0 rounded-full border border-border bg-muted/60 px-1.5 py-0.5 text-[10px]">
                                  {t(
                                    `customer.type.${c.customerType ?? "individual"}`,
                                  )}
                                </span>
                              </div>
                              <span
                                className="shrink-0 font-mono text-[11px] text-muted-foreground"
                                dir="ltr"
                              >
                                {c.phone}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-2 border-b border-border pb-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">
                      {t("pos.subtotal")}
                    </span>
                    <Money minor={grossSubtotalMinor} />
                  </div>

                  {totalDiscountMinor > 0 && (
                    <div className="flex items-center justify-between text-xs text-amber-700 dark:text-amber-300">
                      <span>{t("pos.totalDiscounts")}</span>
                      <span>
                        -<Money minor={totalDiscountMinor} />
                      </span>
                    </div>
                  )}

                  {canDiscount && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-muted-foreground">
                          {t("pos.invoiceDiscount")}
                        </span>
                        <div className="flex items-center gap-1">
                          <select
                            value={invoiceDiscountType}
                            onChange={(e) => {
                              setInvoiceDiscountType(
                                e.target.value as "amount" | "percent",
                              );
                              setInvoiceDiscountMajor("");
                            }}
                            className="h-8 rounded-lg border border-input bg-background px-1.5 text-[11px] outline-none"
                          >
                            <option value="amount">
                              {t("pos.discountTypeAmount")}
                            </option>
                            <option value="percent">
                              {t("pos.discountTypePercent")}
                            </option>
                          </select>
                          <input
                            type="text"
                            dir="ltr"
                            inputMode="decimal"
                            placeholder={
                              invoiceDiscountType === "percent" ? "0%" : "0.00"
                            }
                            value={invoiceDiscountMajor}
                            onChange={(e) =>
                              setInvoiceDiscountMajor(e.target.value)
                            }
                            className="num h-8 w-20 rounded-lg border border-input bg-background px-2 text-xs outline-none focus:border-ring"
                          />
                        </div>
                      </div>
                      {invDiscMinor > 0 && (
                        <input
                          type="text"
                          value={discountReason}
                          onChange={(e) => setDiscountReason(e.target.value)}
                          placeholder={t("pos.discountReasonPlaceholder")}
                          className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-xs outline-none focus:border-ring"
                        />
                      )}
                    </div>
                  )}

                  {!isDelivery &&
                    selectedCustomer &&
                    availableCreditMinor > 0 && (
                      <label className="flex cursor-pointer items-center justify-between rounded-lg bg-emerald-500/10 px-2.5 py-1.5 text-xs">
                        <span className="flex items-center gap-2 font-semibold text-emerald-800 dark:text-emerald-300">
                          <input
                            type="checkbox"
                            checked={applyCustomerCredit}
                            onChange={(e) =>
                              setApplyCustomerCredit(e.target.checked)
                            }
                            className="size-3.5 rounded"
                          />
                          {t("pos.applyCredit")}
                        </span>
                        <Money minor={availableCreditMinor} tone="deposit" />
                      </label>
                    )}

                  {!isDelivery && creditAppliedMinor > 0 && (
                    <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-300">
                      <span>{t("pos.creditApplied")}</span>
                      <span>
                        -<Money minor={creditAppliedMinor} />
                      </span>
                    </div>
                  )}

                  {isDelivery && deliveryFeeMinor > 0 && (
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{t("delivery.fee")}</span>
                      <Money minor={deliveryFeeMinor} />
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2 text-base font-bold">
                    <span>
                      {isDelivery
                        ? t("delivery.expectedCash")
                        : t("pos.totalDue")}
                    </span>
                    <Money
                      minor={dueAfterCreditMinor}
                      tone="credit"
                      className="text-xl font-extrabold"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                {isDelivery ? (
                  <div
                    data-testid="pos-delivery-deferred-card"
                    className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between font-bold text-amber-900 dark:text-amber-200">
                      <span>{t("status.pending_collection")}</span>
                      <Money minor={totalDueMinor} />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>{t("pos.subtotal")}</span>
                      <Money
                        minor={Math.max(0, subtotalMinor - invDiscMinor)}
                      />
                    </div>
                    {deliveryFeeMinor > 0 && (
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{t("delivery.fee")}</span>
                        <Money minor={deliveryFeeMinor} />
                      </div>
                    )}
                    <p className="pt-1 text-[11px] text-amber-800 dark:text-amber-300">
                      {t("delivery.deferredCollectionHint")}
                    </p>
                    {!deliveryAssigneeId && (
                      <p className="font-semibold text-destructive">
                        {t("delivery.selectAssignee")}
                      </p>
                    )}
                  </div>
                ) : (
                  <>
                    {/* Multi-Method Manual Payment Lines */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold">
                          {t("payment.methods")} ({currency})
                        </label>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const remaining = Math.max(
                                0,
                                dueAfterCreditMinor -
                                  parsedPayments
                                    .slice(0, -1)
                                    .reduce((s, p) => s + p.amountMinor, 0),
                              );
                              setPaymentRows((prev) =>
                                prev.map((row, idx) =>
                                  idx === prev.length - 1
                                    ? {
                                        ...row,
                                        amountMajor: (remaining / 100).toFixed(
                                          2,
                                        ),
                                      }
                                    : row,
                                ),
                              );
                            }}
                            className="cursor-pointer rounded-md border border-border bg-muted/50 px-2 py-0.5 text-[10px] font-bold hover:bg-accent"
                          >
                            {t("payment.exactDue")}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPaymentRows((prev) => [
                                ...prev,
                                {
                                  paymentMethod:
                                    prev[0]?.paymentMethod === "cash"
                                      ? "wallet"
                                      : "cash",
                                  amountMajor: "",
                                  referenceNumber: "",
                                },
                              ])
                            }
                            className="cursor-pointer text-[11px] font-semibold text-main-color hover:underline"
                          >
                            + {t("payment.addSplit")}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {paymentRows.map((row, idx) => (
                          <div
                            key={idx}
                            className="space-y-1.5 rounded-xl border border-border bg-muted/20 p-2"
                          >
                            <div className="flex items-center gap-1.5">
                              <select
                                value={row.paymentMethod}
                                onChange={(e) => {
                                  const val = e.target.value as PaymentMethod;
                                  setPaymentRows((prev) =>
                                    prev.map((r, i) =>
                                      i === idx
                                        ? { ...r, paymentMethod: val }
                                        : r,
                                    ),
                                  );
                                }}
                                className="h-9 flex-1 rounded-lg border border-input bg-background px-2 text-xs font-semibold outline-none"
                              >
                                {PAYMENT_METHOD_OPTIONS.map((m) => (
                                  <option key={m} value={m}>
                                    {t(`status.${m}`)}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                dir="ltr"
                                inputMode="decimal"
                                placeholder="0.00"
                                value={row.amountMajor}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setPaymentRows((prev) =>
                                    prev.map((r, i) =>
                                      i === idx
                                        ? { ...r, amountMajor: val }
                                        : r,
                                    ),
                                  );
                                }}
                                className="num h-9 w-28 rounded-lg border border-input bg-background px-2.5 text-sm font-bold outline-none focus:border-main-color"
                              />
                              {paymentRows.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPaymentRows((prev) =>
                                      prev.filter((_, i) => i !== idx),
                                    )
                                  }
                                  className="cursor-pointer rounded p-1 text-destructive hover:bg-destructive/10"
                                >
                                  <FiTrash2 className="size-3.5" />
                                </button>
                              )}
                            </div>
                            {row.paymentMethod !== "cash" && (
                              <input
                                type="text"
                                dir="ltr"
                                placeholder={t("payment.referencePlaceholder")}
                                value={row.referenceNumber}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setPaymentRows((prev) =>
                                    prev.map((r, i) =>
                                      i === idx
                                        ? { ...r, referenceNumber: val }
                                        : r,
                                    ),
                                  );
                                }}
                                className="h-8 w-full rounded-lg border border-input bg-background px-2.5 font-mono text-[11px] outline-none focus:border-ring"
                              />
                            )}
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        {[50, 100, 200, 500].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() =>
                              setPaymentRows((prev) => {
                                const cashIdx = prev.findIndex(
                                  (r) => r.paymentMethod === "cash",
                                );
                                if (cashIdx >= 0) {
                                  return prev.map((r, i) =>
                                    i === cashIdx
                                      ? { ...r, amountMajor: String(amt) }
                                      : r,
                                  );
                                }
                                return [
                                  {
                                    paymentMethod: "cash",
                                    amountMajor: String(amt),
                                    referenceNumber: "",
                                  },
                                  ...prev,
                                ];
                              })
                            }
                            className="num cursor-pointer rounded-lg border border-border bg-muted/50 py-1.5 text-xs font-bold hover:bg-accent"
                          >
                            {amt}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Customer Account Options for Partial Payment or Overpayment */}
                    {cart.length > 0 && selectedCustomer && unpaidMinor > 0 && (
                      <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
                        <input
                          type="checkbox"
                          checked={allowPartialPayment}
                          onChange={(e) =>
                            setAllowPartialPayment(e.target.checked)
                          }
                          className="size-4 rounded"
                        />
                        <span>
                          {t("pos.allowPartialOnAccount")} (
                          <Money minor={unpaidMinor} />)
                        </span>
                      </label>
                    )}

                    {cart.length > 0 && selectedCustomer && excessMinor > 0 && (
                      <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                        <input
                          type="checkbox"
                          checked={transferOverpaymentToCredit}
                          onChange={(e) =>
                            setTransferOverpaymentToCredit(e.target.checked)
                          }
                          className="size-4 rounded"
                        />
                        <span>
                          {t("pos.transferOverpaymentCredit")} (
                          <Money minor={excessMinor} />)
                        </span>
                      </label>
                    )}

                    {cart.length > 0 && (
                      <div
                        className={`rounded-xl p-3 text-sm font-semibold ${
                          paymentSettledValid
                            ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                            : "bg-red-500/15 text-red-700 dark:text-red-300"
                        }`}
                      >
                        {nonCashOverpaymentInvalid ? (
                          <span className="text-xs">
                            {t("pos.nonCashOverpayHint")}
                          </span>
                        ) : unpaidMinor > 0 ? (
                          allowPartialPayment && selectedCustomer ? (
                            <div className="flex items-center justify-between text-xs">
                              <span>{t("pos.remainingToDebt")}</span>
                              <Money minor={unpaidMinor} />
                            </div>
                          ) : (
                            <span className="text-xs">
                              {selectedCustomer
                                ? t("pos.partialHintSelect")
                                : t("pos.insufficientCash")}
                            </span>
                          )
                        ) : transferOverpaymentToCredit && excessMinor > 0 ? (
                          <div className="flex items-center justify-between text-xs">
                            <span>{t("pos.addedToCredit")}</span>
                            <Money minor={excessMinor} tone="deposit" />
                          </div>
                        ) : (
                          <div className="flex items-center justify-between">
                            <span>{t("pos.changeReturned")}</span>
                            <Money minor={changeMinor} tone="deposit" />
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}

                <input
                  type="text"
                  placeholder={`${t("app.notes")} (${t("app.optional")})`}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
                />

                {saleTxGuard.isUnconfirmed && (
                  <UnconfirmedTransactionAlert
                    verifying={saleTxGuard.verifying}
                    onVerify={() =>
                      void saleTxGuard.verify({
                        onAlreadyCompleted: (result) => {
                          if (result.sale) {
                            setLastReceipt(result.sale);
                          }
                          invalidateAfterMutation("sale_created");
                          clearDraftInvoice();
                        },
                      })
                    }
                    onDismiss={saleTxGuard.clearUnconfirmed}
                  />
                )}

                <AppButton
                  className="h-12 w-full text-base"
                  disabled={!canCheckout || saleTxGuard.isUnconfirmed}
                  loading={submitting}
                  onClick={handleCompleteSale}
                >
                  <FiCheckCircle className="size-5" />
                  {t("pos.completeSale")}
                </AppButton>

                <p className="text-center text-[11px] text-muted-foreground">
                  {t("payment.manualNoGatewayNotice")}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Camera Scanner Dialog (continuous or single scan) */}
      <CameraScannerDialog
        open={cameraOpen}
        onClose={() => {
          setCameraOpen(false);
          window.setTimeout(() => scanRef.current?.focus(), 40);
        }}
        onDetect={(code) => enqueueScan(code)}
      />

      {/* AI Medicine Package Image Identification (separate from Supplier Invoice OCR) */}
      <PosImageIdentifyModal
        open={imageIdentifyOpen}
        onClose={() => {
          setImageIdentifyOpen(false);
          window.setTimeout(() => scanRef.current?.focus(), 40);
        }}
        branchId={activeBranchId}
        onConfirmCandidate={addImageCandidateToCart}
      />

      {/* AI Prescription Scanner & Sales Preparation Modal (Subscription + Permission Gated) */}
      <PrescriptionScanModal
        open={prescriptionModalOpen}
        onClose={() => {
          setPrescriptionModalOpen(false);
          window.setTimeout(() => scanRef.current?.focus(), 40);
        }}
        branchId={activeBranchId}
        onConfirmToPos={addPrescriptionItemsToCart}
      />

      <Modal
        open={rxUpgradeOpen}
        onClose={() => setRxUpgradeOpen(false)}
        title={t("prescription.scanWithAi")}
        size="sm"
      >
        <FeatureUpgradeNotice
          title={t("prescription.scanWithAi")}
          reason={rxSubAccess.reason}
          isOwner={isOwner}
        />
      </Modal>

      {/* Unknown Barcode Dialog */}
      <UnknownBarcodeDialog
        open={!!unknownScan}
        onClose={() => setUnknownScan(null)}
        scanResult={unknownScan}
        branchId={activeBranchId || undefined}
        canManage={isOwner}
        onResolved={(_med, scan) => {
          enqueueScan(scan.parsed.barcode);
        }}
        onRetryScan={() => setCameraOpen(true)}
        onManualBarcode={(code) => enqueueScan(code)}
      />

      {/* Owner-Only Out-of-Stock Sale Confirmation Modal */}
      <Modal
        open={Boolean(outOfStockModal)}
        onClose={() => {
          if (!submitting) {
            setOutOfStockModal(null);
          }
        }}
        title={t("pos.outOfStockConfirmTitle")}
        size="lg"
      >
        {outOfStockModal && (
          <form onSubmit={handleConfirmOutOfStockSale} className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
              <FiAlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="space-y-1">
                <p className="font-bold">{t("pos.outOfStockConfirmPrompt")}</p>
                {outOfStockModal.stockChanged && (
                  <p className="font-semibold text-destructive">
                    {t("pos.outOfStockChangedWarning")}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              {outOfStockModal.shortages.map((s) => (
                <div
                  key={s.key}
                  data-testid={`oos-confirm-row-${s.key}`}
                  className="rounded-xl border border-border bg-muted/20 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-bold text-foreground">
                      {s.medicineName}
                      {!s.medicineId && s.catalogRefId && (
                        <span className="ms-1.5 rounded-full border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                          {t("pos.matchReferenceOnly")}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="rounded-md bg-muted px-2 py-0.5">
                        {t("pos.available")}:{" "}
                        <strong className="num">{s.availableBaseQty}</strong>
                      </span>
                      <span className="rounded-md bg-muted px-2 py-0.5">
                        {t("pos.requestedQty")}:{" "}
                        <strong className="num">{s.requestedBaseQty}</strong>
                      </span>
                      <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-amber-800 dark:text-amber-300">
                        {t("pos.shortageQty")}:{" "}
                        <strong className="num">{s.shortageBaseQty}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2">
                    {s.reliableUnitCostMinor && s.reliableUnitCostMinor > 0 ? (
                      <div className="text-[11px] text-muted-foreground">
                        {t("pos.outOfStockReferenceCost")}:{" "}
                        <Money
                          minor={s.reliableUnitCostMinor}
                          className="font-bold text-foreground"
                        />
                        {s.stripsPerPack >= 2 && (
                          <span className="ms-1">
                            / {t("packaging.stripUnit")}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="flex w-full flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor={`oos-cost-${s.key}`}
                          className="text-[11px] font-semibold text-amber-800 dark:text-amber-300"
                        >
                          {t("pos.outOfStockEnterUnitCost")} *
                          {s.stripsPerPack >= 2 && (
                            <span className="ms-1 font-normal text-muted-foreground">
                              ({t("packaging.stripUnit")})
                            </span>
                          )}
                        </label>
                        <input
                          id={`oos-cost-${s.key}`}
                          type="text"
                          dir="ltr"
                          inputMode="decimal"
                          required
                          placeholder="0.00"
                          value={shortageCostInputs[s.key] ?? ""}
                          onChange={(e) =>
                            setShortageCostInputs((prev) => ({
                              ...prev,
                              [s.key]: e.target.value,
                            }))
                          }
                          className="num h-8 w-32 rounded-lg border border-amber-500 bg-background px-2.5 text-xs font-bold outline-none focus:border-ring"
                        />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
              <AppButton
                type="button"
                variant="outline"
                disabled={submitting}
                data-testid="oos-confirm-cancel-btn"
                onClick={() => setOutOfStockModal(null)}
              >
                {t("pos.outOfStockCancel")}
              </AppButton>
              <AppButton
                type="submit"
                variant="default"
                loading={submitting}
                data-testid="oos-confirm-continue-btn"
              >
                {t("pos.outOfStockContinue")}
              </AppButton>
            </div>
          </form>
        )}
      </Modal>

      {/* Supervisor Approval Modal for Exceptional Discounts */}
      <Modal
        open={approverModalOpen}
        onClose={() => setApproverModalOpen(false)}
        title={t("pos.supervisorApproval")}
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!approverEmail.trim() || !approverPassword) return;
            executeSale({
              email: approverEmail.trim(),
              password: approverPassword,
            });
          }}
          className="space-y-3"
        >
          <p className="text-xs text-muted-foreground">
            {t("pos.supervisorHint")}
          </p>
          <input
            type="email"
            required
            dir="ltr"
            value={approverEmail}
            onChange={(e) => setApproverEmail(e.target.value)}
            placeholder={t("auth.email")}
            className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-ring"
          />
          <input
            type="password"
            required
            dir="ltr"
            value={approverPassword}
            onChange={(e) => setApproverPassword(e.target.value)}
            placeholder={t("auth.password")}
            className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-ring"
          />
          <div className="flex justify-end gap-2">
            <AppButton
              type="button"
              variant="outline"
              onClick={() => setApproverModalOpen(false)}
            >
              {t("app.cancel")}
            </AppButton>
            <AppButton type="submit" loading={submitting}>
              {t("app.confirm")}
            </AppButton>
          </div>
        </form>
      </Modal>

      {/* Quick Create Customer Modal */}
      <Modal
        open={quickAddCustOpen}
        onClose={() => setQuickAddCustOpen(false)}
        title={t("customer.newCustomer")}
      >
        <form onSubmit={handleQuickCreateCustomer} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("customer.typeLabel")} *
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(["individual", "institution"] as CustomerType[]).map((ct) => (
                <button
                  key={ct}
                  type="button"
                  onClick={() => setNewCustType(ct)}
                  aria-pressed={newCustType === ct}
                  className={`h-10 cursor-pointer rounded-xl border px-3 text-xs font-bold transition ${
                    newCustType === ct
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
              value={newCustPhone}
              onChange={(e) => setNewCustPhone(e.target.value)}
              placeholder="+201001234567"
              className="h-10 w-full rounded-xl border border-input bg-background px-3 font-mono text-sm outline-none focus:border-ring"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("customer.name")} ({t("app.optional")})
            </label>
            <input
              value={newCustName}
              onChange={(e) => setNewCustName(e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-ring"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("customer.address")} ({t("app.optional")})
            </label>
            <input
              value={newCustAddress}
              onChange={(e) => setNewCustAddress(e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-ring"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <AppButton
              type="button"
              variant="outline"
              onClick={() => setQuickAddCustOpen(false)}
            >
              {t("app.cancel")}
            </AppButton>
            <AppButton type="submit" loading={savingCust}>
              {t("app.save")}
            </AppButton>
          </div>
        </form>
      </Modal>

      {/* Completed Sales Invoice Details Modal */}
      <Modal
        open={receiptDetailOpen && !!lastReceipt}
        onClose={() => setReceiptDetailOpen(false)}
        title={`${t("sales.invoiceDetail")} — ${lastReceipt?.invoiceNumber ?? ""}`}
        size="lg"
      >
        {lastReceipt && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 p-3">
              <div className="space-y-0.5">
                <div className="font-bold">
                  {lastReceipt.branch?.name || activeBranchName} ·{" "}
                  {lastReceipt.cashier?.fullName || profile?.fullName || "—"}
                </div>
                <div className="text-muted-foreground">
                  {formatDateTime(lastReceipt.soldAt, locale)}
                </div>
                {lastReceipt.customer && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="font-semibold text-foreground">
                      {lastReceipt.customer.name || lastReceipt.customer.phone}
                    </span>
                    <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-semibold">
                      {t(
                        `customer.type.${lastReceipt.customer.customerType ?? "individual"}`,
                      )}
                    </span>
                    <span className="font-mono text-muted-foreground" dir="ltr">
                      {lastReceipt.customer.phone}
                    </span>
                  </div>
                )}
              </div>
              <StatusBadge value={lastReceipt.status} />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-start">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 text-start">{t("pos.medicine")}</th>
                    <th className="py-2 text-center">{t("pos.qty")}</th>
                    <th className="py-2 text-end">{t("pos.price")}</th>
                    <th className="py-2 text-end">{t("pos.lineTotal")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {lastReceipt.items?.map((it) => (
                    <tr key={it._id}>
                      <td className="py-2 font-semibold">
                        <div>{it.medicineName}</div>
                        {it.soldWithoutStock && (it.shortageQuantity ?? 0) > 0 && (
                          <div className="mt-0.5 inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                            {t("pos.soldWithoutStockDetail", {
                              shortage: it.shortageQuantity ?? 0,
                              total: it.quantity,
                            })}
                          </div>
                        )}
                      </td>
                      <td className="num py-2 text-center">
                        {(it.stripsPerPackSnapshot ?? 1) >= 2 && it.saleUnit
                          ? `${it.saleQuantity ?? it.quantity} ${
                              it.saleUnit === "strip"
                                ? t("packaging.stripUnit")
                                : t("packaging.packUnit")
                            }`
                          : it.quantity}
                      </td>
                      <td className="py-2 text-end">
                        <Money
                          minor={
                            it.saleUnitPriceMinor ??
                            it.unitSellingPriceMinor ??
                            it.unitPriceMinor
                          }
                        />
                      </td>
                      <td className="py-2 text-end font-bold">
                        <Money minor={it.lineTotalMinor} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-1.5 border-t border-border pt-3">
              <div className="flex justify-between text-sm font-bold">
                <span>{t("pos.totalDue")}</span>
                <Money minor={lastReceipt.totalMinor} />
              </div>
              {lastReceipt.payments?.map((p, idx) => (
                <div
                  key={idx}
                  className="flex justify-between text-muted-foreground"
                >
                  <span>{t(`status.${p.paymentMethod}`)}</span>
                  <Money minor={p.amountMinor} />
                </div>
              ))}
              {(lastReceipt.creditAppliedMinor ?? 0) > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
                  <span>{t("pos.creditApplied")}</span>
                  <Money minor={lastReceipt.creditAppliedMinor ?? 0} />
                </div>
              )}
              {(lastReceipt.unpaidMinor ?? 0) > 0 && (
                <div className="flex justify-between font-semibold text-red-700 dark:text-red-300">
                  <span>{t("pos.remainingToDebt")}</span>
                  <Money minor={lastReceipt.unpaidMinor ?? 0} />
                </div>
              )}
              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <AppButton variant="outline" size="sm" onClick={printReceipt}>
                  <FiPrinter className="size-3.5" />
                  {t("app.printReceipt")}
                </AppButton>
                <a
                  href={`/api/sales/${lastReceipt._id}/pdf?lang=${locale}&format=a4`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-input bg-background px-3 text-xs font-semibold hover:bg-accent"
                >
                  <FiDownload className="size-3.5" />
                  {t("pdf.exportA4")}
                </a>
                <a
                  href={`/api/sales/${lastReceipt._id}/pdf?lang=${locale}&format=thermal`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-input bg-background px-3 text-xs font-semibold hover:bg-accent"
                >
                  <FiDownload className="size-3.5" />
                  {t("pdf.exportThermal")}
                </a>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* 80mm Thermal Print Receipt (hidden on screen, revealed on print) */}
      {lastReceipt && (
        <div className="print-only-receipt" dir={dir}>
          <div style={{ textAlign: "center", marginBottom: "8px" }}>
            {branding.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={branding.logoUrl}
                alt={branding.displayName}
                style={{
                  maxHeight: "42px",
                  maxWidth: "120px",
                  objectFit: "contain",
                  margin: "0 auto 4px",
                  display: "block",
                }}
              />
            )}
            {(lastReceipt.branch?.receiptHeader || branding.receiptHeader) && (
              <div style={{ fontWeight: 600, fontSize: "11px" }}>
                {lastReceipt.branch?.receiptHeader || branding.receiptHeader}
              </div>
            )}
            <div style={{ fontWeight: 800, fontSize: "15px" }}>
              {branding.displayName}
            </div>
            {branding.commercialName &&
              branding.commercialName !== branding.displayName && (
                <div style={{ fontSize: "11px" }}>
                  {branding.commercialName}
                </div>
              )}
            {lastReceipt.branch?.name && (
              <div style={{ fontWeight: 700, fontSize: "12px" }}>
                {lastReceipt.branch.name}
              </div>
            )}
            {(lastReceipt.branch?.phone || branding.primaryPhone) && (
              <div>{lastReceipt.branch?.phone || branding.primaryPhone}</div>
            )}
            {(lastReceipt.branch?.address || branding.address) && (
              <div style={{ fontSize: "10px" }}>
                {lastReceipt.branch?.address || branding.address}
              </div>
            )}
            {branding.taxRegistrationNumber && (
              <div style={{ fontSize: "10px" }}>
                {t("pharmacyProfile.taxRegistrationNumber")}:{" "}
                {branding.taxRegistrationNumber}
              </div>
            )}
            <div>{lastReceipt.invoiceNumber}</div>
            {lastReceipt.customer && (
              <div>
                {lastReceipt.customer.name
                  ? `${lastReceipt.customer.name} · `
                  : ""}
                {lastReceipt.customer.phone}
              </div>
            )}
            <div>{formatDateTime(lastReceipt.soldAt, locale)}</div>
            <div style={{ fontWeight: 700 }}>
              {t(`status.${lastReceipt.paymentMethod}`)}
            </div>
          </div>
          <hr style={{ borderTop: "1px dashed #000", margin: "6px 0" }} />
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={{ textAlign: "start" }}>{t("pos.medicine")}</th>
                <th style={{ textAlign: "center" }}>{t("pos.qty")}</th>
                <th style={{ textAlign: "end" }}>{t("pos.lineTotal")}</th>
              </tr>
            </thead>
            <tbody>
              {lastReceipt.items?.map((it) => (
                <tr key={it._id}>
                  <td>{it.medicineName}</td>
                  <td style={{ textAlign: "center" }}>{it.quantity}</td>
                  <td style={{ textAlign: "end" }}>
                    {formatMinor(it.lineTotalMinor)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <hr style={{ borderTop: "1px dashed #000", margin: "6px 0" }} />
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontWeight: 800,
            }}
          >
            <span>{t("pos.totalDue")}</span>
            <span>
              {formatMinor(lastReceipt.totalMinor)} {currency}
            </span>
          </div>
          {lastReceipt.payments?.map((p, idx) => (
            <div
              key={idx}
              style={{ display: "flex", justifyContent: "space-between" }}
            >
              <span>{t(`status.${p.paymentMethod}`)}</span>
              <span>
                {formatMinor(p.amountMinor)} {currency}
              </span>
            </div>
          ))}
          {(lastReceipt.creditAppliedMinor ?? 0) > 0 && (
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>{t("pos.creditApplied")}</span>
              <span>
                {formatMinor(lastReceipt.creditAppliedMinor ?? 0)} {currency}
              </span>
            </div>
          )}
          {(lastReceipt.unpaidMinor ?? 0) > 0 && (
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>{t("pos.remainingToDebt")}</span>
              <span>
                {formatMinor(lastReceipt.unpaidMinor ?? 0)} {currency}
              </span>
            </div>
          )}
          {lastReceipt.changeReturnedMinor > 0 && (
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>{t("pos.changeReturned")}</span>
              <span>
                {formatMinor(lastReceipt.changeReturnedMinor)} {currency}
              </span>
            </div>
          )}
          {(lastReceipt.branch?.receiptFooter || branding.receiptFooter) && (
            <div style={{ textAlign: "center", marginTop: "10px" }}>
              {lastReceipt.branch?.receiptFooter || branding.receiptFooter}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
