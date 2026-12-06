import type {
  MedicineDiscountRank,
  MedicineScope,
  MedicineStatus,
  PackagingType,
  StockStatus,
} from "./enums";

export type BarcodeFormat =
  | "ean13"
  | "ean8"
  | "upca"
  | "upce"
  | "code128"
  | "code39"
  | "itf"
  | "gtin14"
  | "gs1_datamatrix"
  | "gs1_128"
  | "qr"
  | "other";

export type BarcodeType =
  | "primary"
  | "package"
  | "box"
  | "strip"
  | "manufacturer"
  | "internal";

export type BarcodeSource = "manual" | "scanner" | "ocr" | "external";

export type MedicineDataSource =
  | "eda_official"
  | "verified_local"
  | "imported_unverified"
  | "external_suggestion"
  | "manual";

export type MedicineVerificationStatus =
  | "verified"
  | "unverified"
  | "pending_review";

export type MedicineRegistrationStatus =
  | "registered"
  | "under_review"
  | "unregistered"
  | "unknown";

export interface CatalogImportResult {
  dryRun: boolean;
  dataSource: MedicineDataSource;
  totalRows: number;
  createdCount: number;
  updatedCount: number;
  skippedVerifiedCount: number;
  skippedConflictCount: number;
  errorCount: number;
  errors: Array<{ row: number; error: string }>;
  preview: Array<{
    row: number;
    brandName: string;
    barcode: string | null;
    action: string;
  }>;
}

export interface MedicineBarcodeRecord {
  _id: string | null;
  barcode: string;
  format: BarcodeFormat;
  barcodeType: BarcodeType;
  packageUnit: string;
  conversionFactor: number;
  source: BarcodeSource;
  isVerified: boolean;
  isActive: boolean;
  scope: MedicineScope;
  createdAt?: string;
  updatedAt?: string;
}

export interface Medicine {
  _id: string;
  scope: MedicineScope;
  catalogRefId?: string | null;
  brandName: string;
  brandNameAr?: string;
  genericName?: string;
  alternativeNames?: string[];
  barcode?: string;
  alternativeBarcodes?: string[];
  barcodes?: MedicineBarcodeRecord[];
  manufacturer?: string;
  activeIngredient?: string;
  concentration?: string;
  dosageForm?: string;
  legacyDosageForm?: string | null;
  dosageFormReviewRequired?: boolean;
  packageSize?: string;
  unitOfMeasurement?: string;
  isStripBased?: boolean;
  stripsPerPack?: number;
  unitsPerStrip?: number | null;
  packagingType?: PackagingType;
  imageUrl?: string;
  registrationNumber?: string;
  registrationStatus?: MedicineRegistrationStatus;
  dataSource?: MedicineDataSource;
  verificationStatus?: MedicineVerificationStatus;
  importedAt?: string;
  verifiedAt?: string;
  defaultSellingPriceMinor: number;
  defaultStripSellingPriceMinor?: number | null;
  stripSellingPriceMinor?: number;
  defaultPurchasePriceMinor?: number; // stripped for staff by backend
  discountRank?: MedicineDiscountRank | null; // owner-only
  effectiveDiscountPctBps?: number | null; // owner-only
  minStockThreshold?: number;
  status: MedicineStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface LookupMedicine extends Medicine {
  sellingPriceMinor?: number;
  stripSellingPriceMinor?: number;
  availableQuantity?: number;
  availableCompletePacks?: number;
  availableLooseStrips?: number;
  nearestExpiryDate?: string | null;
  nearestEligibleBatch?: FefoBatchSummary | null;
  daysUntilExpiry?: number | null;
  isNearExpiry?: boolean;
  nearExpiryThresholdDays?: number;
  eligibleBatches?: FefoBatchSummary[];
  stockStatus?: StockStatus;
}

export interface CreateMedicinePayload {
  brandName: string;
  brandNameAr?: string;
  genericName?: string;
  alternativeNames?: string[];
  barcode?: string;
  alternativeBarcodes?: string[];
  manufacturer?: string;
  activeIngredient?: string;
  concentration?: string;
  dosageForm?: string;
  legacyDosageForm?: string | null;
  dosageFormReviewRequired?: boolean;
  packageSize?: string;
  unitOfMeasurement?: string;
  isStripBased?: boolean;
  stripsPerPack?: number;
  unitsPerStrip?: number | null;
  packagingType?: PackagingType;
  imageUrl?: string;
  registrationNumber?: string;
  registrationStatus?: MedicineRegistrationStatus;
  dataSource?: MedicineDataSource;
  defaultPurchasePriceMinor?: number;
  defaultSellingPriceMinor?: number;
  defaultStripSellingPriceMinor?: number | null;
  minStockThreshold?: number;
}

export interface ParsedBarcodeInfo {
  raw: string;
  normalized: string;
  barcode: string;
  gtin: string | null;
  isValidChecksum: boolean | null;
  batchNumber: string | null;
  expiryDate: string | null;
  isExpired: boolean;
  serialNumber: string | null;
  format: BarcodeFormat;
  isGs1: boolean;
  warnings: string[];
  errors: string[];
}

export interface FefoBatchSummary {
  _id: string;
  batchNumber: string;
  expiryDate: string;
  remainingQuantity: number;
  daysUntilExpiry?: number;
  isNearExpiry?: boolean;
}

export interface FefoAllocationPreview {
  batchId: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  remainingAfter: number;
}

export interface BranchStockSnapshot {
  branchId: string;
  sellingPriceMinor: number;
  packageSellingPriceMinor: number;
  availableQuantity: number;
  expiredStockQuantity: number;
  nearestExpiryDate: string | null;
  stockStatus: StockStatus;
}

export interface ExternalBarcodeSuggestion {
  brandName?: string;
  genericName?: string;
  activeIngredient?: string;
  concentration?: string;
  dosageForm?: string;
  manufacturer?: string;
  source: string;
  verified: false;
}

export interface ScanBarcodeResult {
  exists: boolean;
  parsed: ParsedBarcodeInfo;
  medicine: Medicine | null;
  barcodeRecord: MedicineBarcodeRecord | null;
  packageUnit: string | null;
  conversionFactor: number;
  branchStock?: BranchStockSnapshot | null;
  fefoBatches?: {
    availableQuantity: number;
    expiredStockQuantity: number;
    canFulfill: boolean;
    eligibleBatches: FefoBatchSummary[];
    previewAllocations: FefoAllocationPreview[];
  } | null;
  externalSuggestions?: ExternalBarcodeSuggestion[];
}

export interface AddBarcodePayload {
  barcode: string;
  format?: BarcodeFormat;
  barcodeType?: BarcodeType;
  packageUnit?: string;
  conversionFactor?: number;
  source?: BarcodeSource;
  isVerified?: boolean;
}

export interface UpdateBarcodePayload {
  format?: BarcodeFormat;
  barcodeType?: BarcodeType;
  packageUnit?: string;
  conversionFactor?: number;
  isVerified?: boolean;
  isActive?: boolean;
}

export interface UpdateMedicinePayload {
  brandName?: string;
  brandNameAr?: string;
  genericName?: string;
  alternativeNames?: string[];
  barcode?: string;
  manufacturer?: string;
  activeIngredient?: string;
  concentration?: string;
  dosageForm?: string;
  legacyDosageForm?: string | null;
  dosageFormReviewRequired?: boolean;
  packageSize?: string;
  unitOfMeasurement?: string;
  imageUrl?: string;
  registrationNumber?: string;
  registrationStatus?: MedicineRegistrationStatus;
  dataSource?: MedicineDataSource;
  defaultPurchasePriceMinor?: number;
  defaultSellingPriceMinor?: number;
  minStockThreshold?: number;
}

export interface PartialBarcodeMatch {
  source: "pharmacy" | "catalog";
  matchType: "exact" | "prefix";
  medicineId: string | null;
  catalogRefId: string | null;
  brandName: string;
  brandNameAr?: string;
  genericName?: string;
  manufacturer?: string;
  activeIngredient?: string;
  dosageForm?: string;
  concentration?: string;
  packageSize?: string;
  unitOfMeasurement?: string;
  isStripBased: boolean;
  stripsPerPack: number;
  packagingType?: PackagingType;
  matchedBarcode: string;
  matchedBarcodes: string[];
  sellingPriceMinor: number;
  stripSellingPriceMinor: number;
  purchasePriceMinor?: number;
  hasDuplicateBarcode?: boolean;
  availableQuantity?: number;
  availableCompletePacks?: number;
  availableLooseStrips?: number;
  stockStatus?: StockStatus;
}

export interface PartialBarcodeSearchResult {
  query: string;
  normalizedPrefix: string;
  minLength: number;
  exactCount: number;
  prefixCount: number;
  results: PartialBarcodeMatch[];
}
