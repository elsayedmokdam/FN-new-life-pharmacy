"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import {
  FiCheckCircle,
  FiDownload,
  FiImage,
  FiMinus,
  FiPlus,
  FiPrinter,
  FiShoppingCart,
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
import { useT } from "@/i18n/LocaleProvider";
import { formatDate, formatDateTime } from "@/lib/format";
import { formatMinor, parseMinor, parseRateBps, percentOf } from "@/lib/money";
import { computeStripPriceMinor, decomposeStockUnits } from "@/lib/packaging";
import { useAppSelector } from "@/redux/store/hooks";
import {
  createCustomerAction,
  getCustomersAction,
} from "@/services/actions/customers.action";
import { lookupMedicinesAction } from "@/services/actions/medicines.action";
import {
  createSaleAction,
  posScanBarcodeAction,
} from "@/services/actions/sales.action";
import { getCurrentShiftAction } from "@/services/actions/shifts.action";
import { notify } from "@/services/utils/helpers/alerts";
import type { Customer } from "@/services/types/customer_interface";
import type { PaymentMethod, SaleUnit } from "@/services/types/enums";
import type {
  FefoAllocationPreview,
  LookupMedicine,
  ParsedBarcodeInfo,
  ScanBarcodeResult,
} from "@/services/types/medicine_interface";
import type {
  PosImageCandidate,
  PosScanResult,
  SaleInvoice,
} from "@/services/types/sale_interface";
import type { ActiveShift } from "@/services/types/shift_interface";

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

interface CartLine {
  medicineId: string;
  brandName: string;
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
}

export default function PosView({
  initialShift,
  initialBranchId,
}: {
  initialShift: ActiveShift | null;
  initialBranchId: string;
}) {
  const { t, locale, dir } = useT();
  const profile = useAppSelector((s) => s.user.profile);
  const branches = useAppSelector((s) => s.user.branches);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);
  const currency = useAppSelector((s) => s.ui.currency);

  const activeBranchId =
    selectedBranchId || initialBranchId || branches[0]?._id || "";
  const isOwner = profile?.role === "owner";
  const canDiscount =
    isOwner || Boolean(profile?.permissions?.canApplyDiscounts);

  const [shift, setShift] = useState<ActiveShift | null>(initialShift);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<LookupMedicine[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [invoiceDiscountType, setInvoiceDiscountType] = useState<
    "amount" | "percent"
  >("amount");
  const [invoiceDiscountMajor, setInvoiceDiscountMajor] = useState("");
  const [discountReason, setDiscountReason] = useState("");
  const [approverModalOpen, setApproverModalOpen] = useState(false);
  const [approverEmail, setApproverEmail] = useState("");
  const [approverPassword, setApproverPassword] = useState("");
  const [paymentRows, setPaymentRows] = useState<PaymentDraftRow[]>([
    { paymentMethod: "cash", amountMajor: "", referenceNumber: "" },
  ]);
  const [applyCustomerCredit, setApplyCustomerCredit] = useState(false);
  const [transferOverpaymentToCredit, setTransferOverpaymentToCredit] =
    useState(false);
  const [allowPartialPayment, setAllowPartialPayment] = useState(false);
  const [notes, setNotes] = useState("");
  const [lastReceipt, setLastReceipt] = useState<SaleInvoice | null>(null);
  const [submitting, startSubmit] = useTransition();

  const [scanLoading, setScanLoading] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [imageIdentifyOpen, setImageIdentifyOpen] = useState(false);
  const [lastGs1, setLastGs1] = useState<ParsedBarcodeInfo | null>(null);
  const [unknownScan, setUnknownScan] = useState<ScanBarcodeResult | null>(null);

  // Customer linking state (Sales Invoice -> Customer)
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerHits, setCustomerHits] = useState<Customer[]>([]);
  const [quickAddCustOpen, setQuickAddCustOpen] = useState(false);
  const [newCustPhone, setNewCustPhone] = useState("");
  const [newCustName, setNewCustName] = useState("");
  const [newCustAddress, setNewCustAddress] = useState("");
  const [savingCust, setSavingCust] = useState(false);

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
    if (!activeBranchId || q.length < 2) return;
    const timer = setTimeout(async () => {
      const res = await lookupMedicinesAction({
        branchId: activeBranchId,
        q,
        limit: 12,
      });
      if (res.ok) setResults(res.data.data);
    }, 200);
    return () => clearTimeout(timer);
  }, [search, activeBranchId]);

  useEffect(() => {
    const q = customerSearch.trim();
    if (q.length < 3 || selectedCustomer) return;
    const timer = setTimeout(async () => {
      const res = await getCustomersAction({ search: q, limit: 6 });
      if (res.ok) setCustomerHits(res.data.data.data);
    }, 250);
    return () => clearTimeout(timer);
  }, [customerSearch, selectedCustomer]);

  const handleQuickCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustPhone.trim()) return;
    setSavingCust(true);
    try {
      const res = await createCustomerAction({
        phone: newCustPhone.trim(),
        name: newCustName.trim() || undefined,
        address: newCustAddress.trim() || undefined,
      });
      if (!res.ok) return notify.apiError(res.error);
      setSelectedCustomer(res.data.data);
      setCustomerSearch("");
      setCustomerHits([]);
      setQuickAddCustOpen(false);
      setNewCustPhone("");
      setNewCustName("");
      setNewCustAddress("");
      notify.success(t("app.createdSuccess"));
    } finally {
      setSavingCust(false);
    }
  };

  const addManualLookupToCart = (med: LookupMedicine) => {
    const available = med.availableQuantity ?? 0;
    const isStrip = Boolean(med.isStripBased);
    const stripsPerPack = isStrip ? Math.max(2, med.stripsPerPack ?? 2) : 1;
    const packPrice = med.sellingPriceMinor ?? med.defaultSellingPriceMinor ?? 0;
    const stripPrice =
      med.stripSellingPriceMinor ??
      computeStripPriceMinor(
        packPrice,
        stripsPerPack,
        med.defaultStripSellingPriceMinor ?? null,
      );
    const defaultUnit: SaleUnit =
      isStrip && available < stripsPerPack ? "strip" : "pack";
    const stepBase = isStrip && defaultUnit === "pack" ? stripsPerPack : 1;

    setCart((prev) => {
      const idx = prev.findIndex((l) => l.medicineId === med._id);
      if (idx >= 0) {
        const line = prev[idx];
        const lineStep =
          line.isStripBased && line.saleUnit === "pack" ? line.stripsPerPack : 1;
        const nextBase = line.quantity + lineStep;
        if (available > 0 && nextBase > available) {
          notify.error(t("pos.maxStockReached"));
          return prev;
        }
        const next = [...prev];
        next[idx] = {
          ...line,
          saleQuantity: line.saleQuantity + 1,
          quantity: nextBase,
        };
        return next;
      }
      if (available <= 0) {
        notify.error(t("pos.maxStockReached"));
        return prev;
      }
      const activePrice = defaultUnit === "strip" ? stripPrice : packPrice;
      return [
        ...prev,
        {
          medicineId: med._id,
          brandName: med.brandName,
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
        },
      ];
    });
    setSearch("");
    setResults([]);
    scanRef.current?.focus();
  };

  const addImageCandidateToCart = (cand: PosImageCandidate) => {
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.medicineId === cand.medicineId);
      if (idx >= 0) {
        const line = prev[idx];
        const lineStep =
          line.isStripBased && line.saleUnit === "pack" ? line.stripsPerPack : 1;
        if (line.quantity + lineStep > cand.availableQuantity) {
          notify.error(t("pos.maxStockReached"));
          return prev;
        }
        const next = [...prev];
        next[idx] = {
          ...line,
          saleQuantity: line.saleQuantity + 1,
          quantity: line.quantity + lineStep,
          availableQuantity: cand.availableQuantity,
          fefoPreview: cand.fefoPreview,
        };
        return next;
      }
      if (cand.availableQuantity <= 0) {
        notify.error(t("scanner.posOutOfStock"));
        return prev;
      }
      return [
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
    });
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
        ? scan.defaultSaleUnit === "strip" || available < stripsPerPack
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

      setCart((prev) => {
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
          if (nextBase > available) {
            playScanBeep("error");
            notify.error(t("pos.maxStockReached"));
            return prev;
          }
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
          return next;
        }
        if (available < step) {
          playScanBeep("error");
          notify.error(t("scanner.posInsufficientForPack"));
          return prev;
        }
        return [
          ...prev,
          {
            medicineId: med._id,
            brandName: med.brandName,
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
          },
        ];
      });
      setSearch("");
      setResults([]);
      scanRef.current?.focus();
    },
    [t],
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
          // If user typed a medicine name and pressed Enter with a single live search hit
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
    setCart((prev) =>
      prev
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
          if (nextBase > line.availableQuantity) {
            notify.error(t("pos.maxStockReached"));
            return line;
          }
          return { ...line, saleQuantity: nextSaleQty, quantity: nextBase };
        })
        .filter((l) => l.quantity > 0),
    );
  };

  const switchLineSaleUnit = (medicineId: string, nextUnit: SaleUnit) => {
    setCart((prev) =>
      prev.map((line) => {
        if (line.medicineId !== medicineId || !line.isStripBased) return line;
        if (line.saleUnit === nextUnit) return line;
        if (nextUnit === "pack") {
          const maxPacks = Math.floor(
            line.availableQuantity / line.stripsPerPack,
          );
          if (maxPacks < 1) {
            notify.error(t("scanner.posInsufficientForPack"));
            return line;
          }
          const nextSaleQty = Math.min(Math.max(1, line.saleQuantity), maxPacks);
          return {
            ...line,
            saleUnit: "pack",
            saleQuantity: nextSaleQty,
            quantity: nextSaleQty * line.stripsPerPack,
            unitPriceMinor: line.packSellingPriceMinor,
            packageUnit: "box",
            conversionFactor: line.stripsPerPack,
          };
        }
        // Switch to strip
        const nextSaleQty = Math.min(
          Math.max(1, line.saleQuantity),
          line.availableQuantity,
        );
        return {
          ...line,
          saleUnit: "strip",
          saleQuantity: nextSaleQty,
          quantity: nextSaleQty,
          unitPriceMinor: line.stripSellingPriceMinor,
          packageUnit: "strip",
          conversionFactor: 1,
        };
      }),
    );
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
      acc + (canDiscount ? Math.max(0, parseMinor(line.discountMajor) ?? 0) : 0),
    0,
  );
  const subtotalMinor = Math.max(0, grossSubtotalMinor - totalLineDiscountsMinor);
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
  const totalDueMinor = Math.max(0, subtotalMinor - invDiscMinor);

  const customerBalanceMinor = selectedCustomer?.balanceMinor ?? 0;
  const availableCreditMinor = Math.max(0, customerBalanceMinor);
  const creditAppliedMinor =
    selectedCustomer && applyCustomerCredit
      ? Math.min(totalDueMinor, availableCreditMinor)
      : 0;
  const dueAfterCreditMinor = Math.max(0, totalDueMinor - creditAppliedMinor);

  const parsedPayments = paymentRows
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
    excessMinor > 0 &&
    !transferOverpaymentToCredit &&
    excessMinor > cashTenderedMinor;
  const changeMinor =
    excessMinor > 0 && !transferOverpaymentToCredit && !nonCashOverpaymentInvalid
      ? excessMinor
      : 0;

  const staffMaxAllowedMinor = isOwner
    ? grossSubtotalMinor
    : percentOf(grossSubtotalMinor, profile?.permissions?.maxDiscountBps ?? 0);
  const needsSupervisorApproval =
    !isOwner &&
    totalDiscountMinor > 0 &&
    (!canDiscount || totalDiscountMinor > staffMaxAllowedMinor);

  const paymentSettledValid =
    !nonCashOverpaymentInvalid &&
    (diffMinor >= 0 || (allowPartialPayment && Boolean(selectedCustomer))) &&
    !(transferOverpaymentToCredit && !selectedCustomer);

  const canCheckout =
    Boolean(shift) &&
    Boolean(activeBranchId) &&
    cart.length > 0 &&
    paymentSettledValid;

  const executeSale = (approver?: { email: string; password: string }) => {
    if (!canCheckout) return;
    startSubmit(async () => {
      const idempotencyKey =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? `pos-${crypto.randomUUID().slice(0, 32)}`
          : `pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const res = await createSaleAction({
        branchId: activeBranchId,
        customerId: selectedCustomer?._id,
        payments: parsedPayments,
        applyCustomerCredit: Boolean(selectedCustomer && applyCustomerCredit),
        transferOverpaymentToCredit: Boolean(
          selectedCustomer && transferOverpaymentToCredit && excessMinor > 0,
        ),
        allowPartialPayment: Boolean(
          selectedCustomer && allowPartialPayment && unpaidMinor > 0,
        ),
        invoiceDiscountMinor: invDiscMinor,
        invoiceDiscountType,
        invoiceDiscountValue: invDiscValue,
        discountReason: discountReason.trim() || undefined,
        discountApprover: approver,
        notes: notes.trim() || undefined,
        idempotencyKey,
        items: cart.map((l) => ({
          medicineId: l.medicineId,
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
      });

      if (!res.ok) return notify.apiError(res.error);
      setLastReceipt(res.data.data);
      setCart([]);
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
      setLastGs1(null);
      notify.success(t("pos.saleSuccess"));
      scanRef.current?.focus();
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
    <div className="space-y-4 p-4 lg:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <StatusBadge
            value={shift ? "open" : "closed"}
            label={
              shift
                ? `${t("dashboard.shiftOpen")} · ${shift.branch?.name ?? ""}`
                : t("pos.openShiftRequired")
            }
          />
          <StatusBadge value="info" label={t("payment.manualMultiMethodBadge")} />
        </div>
        {lastReceipt && (
          <div className="flex flex-wrap items-center gap-1.5">
            <AppButton variant="outline" size="sm" onClick={printReceipt}>
              <FiPrinter className="size-4" />
              {t("app.printReceipt")} ({lastReceipt.invoiceNumber})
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
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Barcode Scanner + Search Results + Cart */}
        <div className="space-y-4 lg:col-span-8">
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
                    !approverModalOpen
                  }
                  loading={scanLoading}
                  value={search}
                  onChange={(val) => {
                    setSearch(val);
                    if (val.trim().length < 2) setResults([]);
                  }}
                  clearOnScan={false}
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
                <span className="hidden sm:inline">{t("pos.aiImageSearch")}</span>
              </AppButton>
            </div>

            {lastGs1 && <GS1DataPreview parsed={lastGs1} compact />}

            {results.length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {results.map((med) => (
                  <button
                    key={med._id}
                    type="button"
                    onClick={() => addManualLookupToCart(med)}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 p-3 text-start transition hover:border-main-color"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold">
                        {med.brandName}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        {med.genericName || med.barcode || "—"}
                      </div>
                    </div>
                    <div className="shrink-0 text-end">
                      <Money
                        minor={
                          med.sellingPriceMinor ?? med.defaultSellingPriceMinor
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
            )}
          </div>

          {/* Cart Table */}
          <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-center text-sm text-muted-foreground">
                <FiShoppingCart className="size-8 opacity-40" />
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
                      <th className="px-2 py-2.5 text-start">
                        {t("pos.price")}
                      </th>
                      <th className="px-2 py-2.5 text-center">
                        {t("pos.qty")}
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
                      const remainingAfter = decomposeStockUnits(
                        Math.max(0, line.availableQuantity - line.quantity),
                        line.stripsPerPack,
                        line.isStripBased,
                      );
                      const packCount =
                        !line.isStripBased &&
                        line.conversionFactor > 1 &&
                        line.quantity % line.conversionFactor === 0
                          ? line.quantity / line.conversionFactor
                          : null;

                      return (
                        <tr key={line.medicineId}>
                          <td className="px-2 py-3 font-semibold">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>{line.brandName}</span>
                              {line.isStripBased ? (
                                <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 text-[10px]">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      switchLineSaleUnit(line.medicineId, "pack")
                                    }
                                    className={`cursor-pointer rounded-md px-2 py-0.5 font-bold transition ${
                                      line.saleUnit === "pack"
                                        ? "bg-main-color text-white shadow-xs"
                                        : "text-muted-foreground hover:text-foreground"
                                    }`}
                                  >
                                    {t("packaging.packUnit")} (×{line.stripsPerPack})
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      switchLineSaleUnit(line.medicineId, "strip")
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
                                <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                  {line.packageUnit}
                                  {line.conversionFactor > 1
                                    ? ` ×${line.conversionFactor}`
                                    : ""}
                                </span>
                              )}
                            </div>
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
                                  {t("pos.available")}: {line.availableQuantity}
                                  {packCount !== null
                                    ? ` · ${packCount} ${line.packageUnit} = ${line.quantity} ${t("scanner.baseUnits")}`
                                    : ""}
                                </>
                              )}
                            </div>
                            {line.fefoPreview && line.fefoPreview.length > 0 && (
                              <div className="mt-0.5 flex flex-wrap gap-1 text-[10px] font-normal text-muted-foreground">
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
                          </td>
                          <td className="px-2 py-3">
                            <Money minor={line.unitPriceMinor} />
                            {line.isStripBased && (
                              <div className="text-[10px] text-muted-foreground">
                                /{" "}
                                {line.saleUnit === "strip"
                                  ? t("packaging.stripUnit")
                                  : t("packaging.packUnit")}
                              </div>
                            )}
                          </td>
                          <td className="px-2 py-3">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => updateQty(line.medicineId, -1)}
                                className="flex size-7 cursor-pointer items-center justify-center rounded-lg border border-border hover:bg-muted"
                              >
                                <FiMinus className="size-3.5" />
                              </button>
                              <span className="num w-8 text-center font-bold">
                                {line.isStripBased
                                  ? line.saleQuantity
                                  : line.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQty(line.medicineId, 1)}
                                className="flex size-7 cursor-pointer items-center justify-center rounded-lg border border-border hover:bg-muted"
                              >
                                <FiPlus className="size-3.5" />
                              </button>
                            </div>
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
                                        ? { ...x, discountMajor: e.target.value }
                                        : x,
                                    ),
                                  )
                                }
                                className="num h-8 w-20 rounded-lg border border-input bg-background px-2 text-xs outline-none focus:border-ring"
                              />
                            </td>
                          )}
                          <td className="px-2 py-3 text-end">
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

        {/* Right: Cash-Only Checkout Panel */}
        <div className="lg:col-span-4">
          <div className="sticky top-4 space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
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
                      <div className="flex items-center gap-1.5 truncate font-bold">
                        {selectedCustomer.customerCode && (
                          <span className="rounded bg-main-color/20 px-1.5 py-0.5 font-mono text-[10px]">
                            #{selectedCustomer.customerCode}
                          </span>
                        )}
                        <span className="truncate">
                          {selectedCustomer.name || selectedCustomer.phone}
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-muted-foreground" dir="ltr">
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
                    <div className="absolute z-30 mt-1 max-h-40 w-full overflow-y-auto rounded-xl border border-border bg-popover p-1 shadow-lg">
                      {customerHits.map((c) => (
                        <button
                          key={c._id}
                          type="button"
                          onClick={() => {
                            setSelectedCustomer(c);
                            setCustomerSearch("");
                            setCustomerHits([]);
                          }}
                          className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-start text-xs hover:bg-muted"
                        >
                          <span className="truncate font-semibold">
                            {c.name || "—"}
                          </span>
                          <span className="font-mono text-[11px] text-muted-foreground" dir="ltr">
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
                <Money minor={subtotalMinor} />
              </div>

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
                        onChange={(e) => setInvoiceDiscountMajor(e.target.value)}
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

              {selectedCustomer && availableCreditMinor > 0 && (
                <label className="flex cursor-pointer items-center justify-between rounded-lg bg-emerald-500/10 px-2.5 py-1.5 text-xs">
                  <span className="flex items-center gap-2 font-semibold text-emerald-800 dark:text-emerald-300">
                    <input
                      type="checkbox"
                      checked={applyCustomerCredit}
                      onChange={(e) => setApplyCustomerCredit(e.target.checked)}
                      className="size-3.5 rounded"
                    />
                    {t("pos.applyCredit")}
                  </span>
                  <Money minor={availableCreditMinor} tone="deposit" />
                </label>
              )}

              {creditAppliedMinor > 0 && (
                <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-300">
                  <span>{t("pos.creditApplied")}</span>
                  <span>
                    -<Money minor={creditAppliedMinor} />
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 text-base font-bold">
                <span>{t("pos.totalDue")}</span>
                <Money
                  minor={dueAfterCreditMinor}
                  tone="credit"
                  className="text-xl font-extrabold"
                />
              </div>
            </div>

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
                                amountMajor: (remaining / 100).toFixed(2),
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
                              i === idx ? { ...r, paymentMethod: val } : r,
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
                              i === idx ? { ...r, amountMajor: val } : r,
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
                              i === idx ? { ...r, referenceNumber: val } : r,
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
                  onChange={(e) => setAllowPartialPayment(e.target.checked)}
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
                  <span className="text-xs">{t("pos.nonCashOverpayHint")}</span>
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

            <input
              type="text"
              placeholder={`${t("app.notes")} (${t("app.optional")})`}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
            />

            <AppButton
              className="h-12 w-full text-base"
              disabled={!canCheckout}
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

      {/* 80mm Thermal Print Receipt (hidden on screen, revealed on print) */}
      {lastReceipt && (
        <div className="print-only-receipt" dir={dir}>
          <div style={{ textAlign: "center", marginBottom: "8px" }}>
            {lastReceipt.branch?.receiptHeader && (
              <div style={{ fontWeight: 700 }}>
                {lastReceipt.branch.receiptHeader}
              </div>
            )}
            <div style={{ fontWeight: 800, fontSize: "14px" }}>
              {lastReceipt.branch?.name || t("app.name")}
            </div>
            {lastReceipt.branch?.phone && <div>{lastReceipt.branch.phone}</div>}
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
          {lastReceipt.branch?.receiptFooter && (
            <div style={{ textAlign: "center", marginTop: "10px" }}>
              {lastReceipt.branch.receiptFooter}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
