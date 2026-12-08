import type {
  CustomerType,
  DeliveryCollectionStatus,
  DeliveryStatus,
  PaymentMethod,
  ReturnCondition,
  SaleInvoiceType,
  SalePaymentStatus,
  SalePaymentSummary,
  SaleStatus,
  SaleUnit,
} from "./enums";
import type {
  DeliveryAssigneeSnapshot,
  DeliveryCollectionRecord,
  DeliveryTimelineEntry,
} from "./delivery_interface";
import type {
  FefoAllocationPreview,
  FefoBatchSummary,
  Medicine,
  MedicineBarcodeRecord,
  ParsedBarcodeInfo,
} from "./medicine_interface";

export interface PosScanResult {
  exists: boolean;
  posReady: boolean;
  reason:
    | "ok"
    | "not_found"
    | "medicine_archived"
    | "expired_only"
    | "out_of_stock"
    | "insufficient_stock";
  parsed: ParsedBarcodeInfo;
  medicine: Medicine | null;
  barcodeRecord: MedicineBarcodeRecord | null;
  isStripBased?: boolean;
  stripsPerPack?: number;
  defaultSaleUnit?: SaleUnit;
  packageUnit: string | null;
  conversionFactor: number;
  requestedPackages: number;
  requestedBaseUnits: number;
  unitSellingPriceMinor: number;
  packSellingPriceMinor?: number;
  stripSellingPriceMinor?: number;
  packageSellingPriceMinor: number;
  availableQuantity: number;
  availableCompletePacks?: number;
  availableLooseStrips?: number;
  expiredStockQuantity: number;
  eligibleBatches: FefoBatchSummary[];
  nearestEligibleBatch?: FefoBatchSummary | null;
  daysUntilExpiry?: number | null;
  isNearExpiry?: boolean;
  nearExpiryThresholdDays?: number;
  fefoPreview: FefoAllocationPreview[];
  warnings: string[];
}

export interface PosImageExtracted {
  arabicName: string | null;
  englishName: string | null;
  activeIngredient: string | null;
  strength: string | null;
  dosageForm: string | null;
  manufacturer: string | null;
  barcode: string | null;
  confidence: number;
  warnings: string[];
}

export interface PosImageCandidate {
  medicineId: string;
  brandName: string;
  brandNameAr?: string;
  genericName?: string;
  activeIngredient?: string;
  concentration?: string;
  dosageForm?: string;
  manufacturer?: string;
  barcode?: string;
  unitOfMeasurement: string;
  confidence: number;
  sellingPriceMinor: number;
  availableQuantity: number;
  expiredStockQuantity: number;
  stockStatus: string;
  fefoPreview: FefoAllocationPreview[];
}

export interface PosImageIdentifyResult {
  provider: string;
  extracted: PosImageExtracted;
  candidates: PosImageCandidate[];
  requiresConfirmation: true;
  warnings: string[];
}

export interface SaleInvoiceItem {
  _id: string;
  medicineId: string | null;
  catalogRefId?: string | null;
  medicineName: string;
  barcode?: string;
  scannedBarcode?: string;
  packageUnit?: string;
  conversionFactor?: number;
  saleUnit?: SaleUnit;
  saleQuantity?: number;
  stripsPerPackSnapshot?: number;
  saleUnitPriceMinor?: number;
  quantity: number;
  returnedQuantity: number;
  remainingReturnable?: number;
  soldWithoutStock?: boolean;
  fulfilledFromStockQuantity?: number;
  shortageQuantity?: number;
  unitPriceMinor: number;
  unitSellingPriceMinor?: number;
  discountMinor: number;
  lineTotalMinor: number;
  unitCostMinor?: number; // owner only
  lineCogsMinor?: number; // owner only
  fulfilledCogsMinor?: number; // owner only
  shortageUnitCostMinor?: number | null; // owner only
  shortageCogsMinor?: number; // owner only
  shortageCostSource?: string | null; // owner only
}

export interface OutOfStockShortageItem {
  key: string;
  medicineId: string | null;
  catalogRefId: string | null;
  medicineName: string;
  requestedBaseQty: number;
  availableBaseQty: number;
  shortageBaseQty: number;
  saleUnit: SaleUnit;
  stripsPerPack: number;
  unitSellingPriceMinor: number;
  reliableUnitCostMinor: number | null;
  costSource: string | null;
  requiresCostInput: boolean;
  stockChanged?: boolean;
}

export interface OutOfStockConfirmationIssues {
  code: "OUT_OF_STOCK_CONFIRMATION_REQUIRED";
  stockChanged?: boolean;
  requiresCostInput?: boolean;
  shortages: OutOfStockShortageItem[];
}

export interface SaleReturnItem {
  _id: string;
  salesInvoiceItemId: string;
  medicineName?: string;
  quantity: number;
  condition: ReturnCondition;
  refundMinor: number;
}

export interface SalePaymentLine {
  paymentMethod: PaymentMethod;
  amountMinor: number;
  referenceNumber?: string | null;
}

export interface SaleReturn {
  _id: string;
  returnNumber?: string;
  salesInvoiceId: string | { _id: string; invoiceNumber: string };
  customerId?: string | null;
  branch?: { _id: string; name: string };
  branchId?: string | { _id: string; name: string };
  processedBy?: { _id: string; fullName: string };
  totalRefundMinor: number;
  paymentMethod: SalePaymentSummary;
  refundPayments?: SalePaymentLine[];
  customerCreditMinor?: number;
  refundMethodOverridden?: boolean;
  refundOverrideReason?: string | null;
  reason: string;
  returnedAt: string;
  restockedCogsMinor?: number; // owner only
  lossCogsMinor?: number; // owner only
  items?: SaleReturnItem[];
}

export interface SaleCustomerSnapshot {
  customerCode?: string;
  phone: string;
  normalizedPhone?: string;
  name?: string;
  customerType?: CustomerType;
  address?: string;
}

export interface SaleInvoice {
  _id: string;
  invoiceNumber: string;
  customerId?: string | null;
  customer?: SaleCustomerSnapshot | null;
  branchId?: string;
  branch?: {
    _id: string;
    name: string;
    address?: string;
    phone?: string;
    receiptHeader?: string;
    receiptFooter?: string;
  };
  cashier?: { _id: string; fullName: string };
  shiftId?: string;
  soldAt: string;
  subtotalMinor: number;
  discountMinor: number;
  invoiceDiscountType?: "percent" | "amount";
  invoiceDiscountValue?: number;
  invoiceDiscountAmountMinor?: number;
  discountReason?: string | null;
  discountApprovedBy?: string | null;
  totalMinor: number;
  paidMinor?: number;
  creditAppliedMinor?: number;
  unpaidMinor?: number;
  overpaymentCreditMinor?: number;
  cashReceivedMinor: number;
  changeReturnedMinor: number;
  paymentMethod: SalePaymentSummary;
  paymentStatus?: SalePaymentStatus;
  payments?: SalePaymentLine[];
  status: SaleStatus;
  invoiceType?: SaleInvoiceType;
  deliveryStatus?: DeliveryStatus | null;
  collectionStatus?: DeliveryCollectionStatus | null;
  stockDeducted?: boolean;
  stockDeductedAt?: string | null;
  hasOutOfStockItems?: boolean;
  outOfStockApprovedBy?: string | null;
  outOfStockConfirmedAt?: string | null;
  dispatchedAt?: string | null;
  dispatchedBy?: { _id: string; fullName: string } | string | null;
  returnedValueMinor?: number;
  settledUnpaidDebtMinor?: number;
  deliveryAssigneeId?: string | null;
  deliveryAssignee?: DeliveryAssigneeSnapshot | null;
  deliveryAddress?: string | null;
  deliveryPhone?: string | null;
  deliveryFeeMinor?: number;
  deliveryNotes?: string | null;
  deliveryTimeline?: DeliveryTimelineEntry[];
  deliverySettledAt?: string | null;
  deliveryCancelledAt?: string | null;
  deliveryCancelReason?: string | null;
  deliveryShortfallAttribution?: "customer_unpaid" | "rider_shortage" | null;
  deliveryRiderShortageMinor?: number;
  deliveryCollections?: DeliveryCollectionRecord[];
  totalCogsMinor?: number; // owner only
  grossProfitMinor?: number; // owner only
  notes?: string;
  items?: SaleInvoiceItem[];
  returns?: SaleReturn[];
}

export interface CreateSalePayload {
  branchId: string;
  customerId?: string;
  customer?: {
    phone: string;
    name?: string;
    customerType?: CustomerType;
    address?: string;
  };
  items: Array<{
    medicineId?: string;
    catalogRefId?: string;
    quantity: number;
    saleUnit?: SaleUnit;
    saleQuantity?: number;
    discountMinor?: number;
    customUnitSellingPriceMinor?: number;
    scannedBarcode?: string;
    packageUnit?: string;
    conversionFactor?: number;
  }>;
  allowOutOfStockSale?: boolean;
  confirmedOutOfStockItems?: Array<{
    medicineId?: string;
    catalogRefId?: string;
    confirmedShortageBaseQty: number;
    shortageUnitCostMinor?: number;
  }>;
  invoiceDiscountMinor?: number;
  invoiceDiscountType?: "percent" | "amount";
  invoiceDiscountValue?: number;
  discountReason?: string;
  discountApprover?: {
    email: string;
    password: string;
  };
  paymentMethod?: PaymentMethod;
  cashReceivedMinor?: number;
  payments?: SalePaymentLine[];
  applyCustomerCredit?: boolean;
  transferOverpaymentToCredit?: boolean;
  allowPartialPayment?: boolean;
  invoiceType?: SaleInvoiceType;
  dispatchNow?: boolean;
  deliveryAssigneeId?: string;
  deliveryAddress?: string;
  deliveryPhone?: string;
  deliveryFeeMinor?: number;
  deliveryNotes?: string;
  notes?: string;
  prescriptionScanId?: string;
  idempotencyKey?: string;
}

export interface CreateReturnPayload {
  salesInvoiceId: string;
  customerPhone?: string;
  items: Array<{
    salesInvoiceItemId: string;
    quantity: number;
    returnUnit?: SaleUnit;
    returnUnitQuantity?: number;
    condition: ReturnCondition;
  }>;
  paymentMethod?: PaymentMethod;
  refundPayments?: SalePaymentLine[];
  refundToCustomerCreditMinor?: number;
  refundOverrideReason?: string;
  reason: string;
  idempotencyKey?: string;
}

export interface ReturnableSaleMatch {
  invoice: SaleInvoice;
  matchedItems: SaleInvoiceItem[];
}

export interface SmartSearchMedicineItem {
  _id: string;
  brandName: string;
  brandNameAr?: string;
  genericName?: string;
  activeIngredient?: string;
  concentration?: string;
  dosageForm?: string;
  manufacturer?: string;
  barcode?: string;
  catalogRefId?: string;
  isStripBased?: boolean;
  stripsPerPack?: number;
  packagingType?: string;
  availableQuantity: number;
  availableCompletePacks?: number;
  availableLooseStrips?: number;
  sellingPriceMinor?: number;
  defaultSellingPriceMinor?: number;
  stripSellingPriceMinor?: number;
  defaultStripSellingPriceMinor?: number;
  nearestExpiryDate?: string | null;
  nearestEligibleBatch?: {
    _id: string;
    batchNumber: string;
    expiryDate: string;
    remainingQuantity: number;
    daysUntilExpiry: number;
    isNearExpiry: boolean;
  } | null;
  daysUntilExpiry?: number | null;
  isNearExpiry?: boolean;
  matchType: "exact" | "similar";
  sellable: boolean;
  similarity?: {
    isSimilar: boolean;
    score: number;
    sameActiveIngredient: boolean;
    sameStrength: boolean;
    sameDosageForm: boolean;
    matchedIngredients: string[];
    referenceName?: string | null;
  };
}

export interface SmartSearchOtherBranchItem {
  medicineId: string;
  brandName: string;
  brandNameAr?: string | null;
  activeIngredient?: string | null;
  concentration?: string | null;
  dosageForm?: string | null;
  manufacturer?: string | null;
  branchId: string;
  branchName: string;
  availableQuantity: number;
  sellingPriceMinor: number;
  matchType: "exact_other_branch" | "similar_other_branch";
  sellable: false;
}

export interface SmartSearchReferenceItem {
  catalogId: string;
  nameEn: string;
  nameAr?: string;
  activeIngredient?: string;
  strength?: string;
  dosageForm?: string;
  manufacturer?: string;
  barcode?: string;
  referencePriceMinor?: number;
  isStripBased?: boolean;
  stripsPerPack?: number;
  packagingType?: string;
  matchType: "reference_only";
  inStock: false;
  sellable: false;
}

export interface PosSmartSearchPayload {
  query: string;
  exactInBranch: SmartSearchMedicineItem[];
  outOfStockInBranch: SmartSearchMedicineItem[];
  similarInBranch: SmartSearchMedicineItem[];
  availableInOtherBranches: SmartSearchOtherBranchItem[];
  referenceOnly: SmartSearchReferenceItem[];
  catalogSearched: boolean;
}
