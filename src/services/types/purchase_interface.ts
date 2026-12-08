import type {
  DiscountType,
  MedicineDiscountRank,
  PurchaseSource,
  PurchaseStatus,
} from "./enums";

export interface PurchaseItemInput {
  medicineId: string;
  quantity: number;
  bonusQuantity?: number;
  unitPurchasePriceMinor: number;
  discountType?: DiscountType;
  discountValue?: number;
  sellingPriceMinor?: number;
  pharmacistDiscountMinor?: number;
  pharmacistDiscountType?: DiscountType;
  pharmacistDiscountPctBps?: number;
  pricingSource?: "barcode_scan" | "manual" | "ocr";
  scannedBarcode?: string;
  effectiveDiscountPctBps?: number | null; // owner-only
  purchaseDiscountRank?: MedicineDiscountRank | null; // owner-only
  batchNumber: string;
  expiryDate: string;
}

export interface PurchaseInvoiceItem {
  _id: string;
  medicineId:
    | string
    | {
        _id: string;
        brandName: string;
        genericName?: string;
        barcode?: string;
        concentration?: string;
      };
  quantity: number;
  bonusQuantity: number;
  unitPurchasePriceMinor: number;
  discountType: DiscountType;
  discountValue: number;
  lineGrossTotalMinor: number;
  lineDiscountMinor: number;
  lineNetTotalMinor: number;
  effectiveUnitCostMinor: number;
  sellingPriceMinor?: number;
  pharmacistDiscountMinor?: number;
  pharmacistDiscountType?: DiscountType;
  pharmacistDiscountPctBps?: number;
  pricingSource?: "barcode_scan" | "manual" | "ocr";
  scannedBarcode?: string;
  effectiveDiscountPctBps?: number | null; // owner-only
  purchaseDiscountRank?: MedicineDiscountRank | null; // owner-only
  batchNumber: string;
  expiryDate: string;
}

export interface PurchaseInvoice {
  _id: string;
  invoiceNumber: string;
  branchId?: { _id: string; name: string; address?: string } | null;
  supplierId?: { _id: string; name: string; phone?: string } | null;
  supplierInvoiceNumber?: string;
  invoiceDate: string;
  source: PurchaseSource;
  ocrJobId?: string;
  invoiceFileId?:
    | string
    | { _id: string; originalName?: string; mimeType?: string; size?: number }
    | null;
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
  statedTotalMinor?: number;
  totalDiscrepancyMinor?: number;
  status: PurchaseStatus;
  notes?: string;
  createdBy?: { _id: string; fullName: string } | null;
  approvedBy?: { _id: string; fullName: string } | null;
  approvedAt?: string;
  cancelledReason?: string;
  createdAt?: string;
  items?: PurchaseInvoiceItem[];
}

export interface CreatePurchasePayload {
  branchId: string;
  supplierId: string;
  supplierInvoiceNumber?: string;
  invoiceDate: string;
  source?: PurchaseSource;
  ocrJobId?: string;
  invoiceFileId?: string;
  statedTotalMinor?: number;
  submitForReview?: boolean;
  notes?: string;
  idempotencyKey?: string;
  items: PurchaseItemInput[];
}

export interface UpdatePurchasePayload {
  supplierId?: string;
  supplierInvoiceNumber?: string;
  invoiceDate?: string;
  statedTotalMinor?: number;
  notes?: string;
  items?: PurchaseItemInput[];
}

export interface OcrMatchCandidate {
  medicineId: string;
  brandName: string;
  brandNameAr?: string;
  concentration?: string;
  dosageForm?: string;
  barcode?: string;
  score: number;
  matchReason: string;
}

export interface OcrCatalogMatch {
  catalogId: string;
  sourceId?: string;
  nameEn: string;
  nameAr?: string;
  activeIngredient?: string;
  manufacturer?: string;
  dosageForm?: string;
  strength?: string;
  unitsPerPackage?: number;
  referencePriceMinor?: number;
  barcode?: string | null;
  hasDuplicateBarcode?: boolean;
  score: number;
  matchReason: string;
}

export interface OcrExtractedItem {
  extractedName?: string;
  nameConfidence?: number;
  quantity?: number;
  bonusQuantity?: number;
  unitPurchasePriceMinor?: number;
  discountType?: DiscountType;
  discountValue?: number;
  sellingPriceMinor?: number;
  batchNumber?: string;
  expiryDate?: string;
  barcode?: string | null;
  activeIngredient?: string | null;
  strength?: string | null;
  dosageForm?: string | null;
  packageSize?: string | null;
  matchedMedicineId?: string | null;
  matchedMedicineName?: string | null;
  matchCandidates?: OcrMatchCandidate[];
  catalogMatch?: OcrCatalogMatch | null;
  catalogMatches?: OcrCatalogMatch[];
  needsReviewConfirm?: boolean;
  ambiguousMatch?: boolean;
  unrecognized?: boolean;
  duplicateItem?: boolean;
  isExpired?: boolean;
  isNearExpiry?: boolean;
  missingFields?: string[];
  lowConfidence?: boolean;
}

export interface OcrJob {
  _id: string;
  branchId: string;
  fileId?: string | { _id: string; originalName?: string; mimeType?: string; size?: number };
  file?: { _id: string; originalName: string; mimeType: string; size: number };
  status: string;
  provider?: string;
  overallConfidence?: number;
  warnings?: string[];
  extractedHeader?: {
    supplierName?: string;
    supplierInvoiceNumber?: string;
    invoiceDate?: string;
    statedTotalMinor?: number;
    matchedSupplierId?: string | null;
    matchedSupplierName?: string | null;
    calculatedTotalMinor?: number;
  };
  extractedItems?: OcrExtractedItem[];
  completedAt?: string;
}
