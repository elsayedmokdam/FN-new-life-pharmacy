import type { PackagingType } from "./enums";
import type { Medicine, ParsedBarcodeInfo } from "./medicine_interface";

export interface ReferenceCatalogEntry {
  _id: string;
  source: string;
  sourceId: string | number;
  sourceSlug?: string;
  nameEn: string;
  nameAr?: string;
  activeIngredient?: string;
  manufacturer?: string;
  dosageForm?: string;
  strength?: string;
  category?: string;
  usesAr?: string;
  unitsPerPackage?: number;
  isStripBased?: boolean;
  stripsPerPack?: number;
  packagingType?: PackagingType;
  referencePriceMinor?: number;
  oldReferencePriceMinor?: number;
  barcode?: string | null;
  rawBarcode?: string;
  barcodes?: string[];
  barcodeFormat?: string | null;
  barcodeValidSource?: boolean;
  barcodeChecksumValid?: boolean | null;
  hasDuplicateBarcode?: boolean;
}

export interface UnifiedBarcodeLookupResult {
  status: "tenant_matched" | "catalog_matched" | "ambiguous_catalog" | "not_found";
  barcode: string | null;
  ambiguous: boolean;
  isAmbiguous?: boolean;
  foundInTenant?: boolean;
  foundInCatalog?: boolean;
  parsed: ParsedBarcodeInfo;
  tenantMedicine: Medicine | null;
  catalogMatches: ReferenceCatalogEntry[];
  packageUnit?: string | null;
  conversionFactor?: number;
  warnings: string[];
}

export interface ConfirmLinkCatalogPayload {
  existingMedicineId?: string;
  catalogRefId?: string;
  brandName: string;
  brandNameAr?: string;
  genericName?: string;
  activeIngredient?: string;
  manufacturer?: string;
  dosageForm?: string;
  concentration?: string;
  packageSize?: string;
  unitOfMeasurement?: string;
  isStripBased?: boolean;
  stripsPerPack?: number;
  unitsPerStrip?: number | null;
  packagingType?: PackagingType;
  defaultPurchasePriceMinor?: number;
  defaultSellingPriceMinor?: number;
  pharmacistDiscountMinor?: number;
  pharmacistDiscountType?: "percent" | "amount";
  pharmacistDiscountPctBps?: number;
  pricingSource?: "barcode_scan" | "ocr_item" | "manual";
  defaultStripSellingPriceMinor?: number | null;
  minStockThreshold?: number;
  barcode?: string;
}

export interface ConfirmLinkCatalogResult {
  action: "created" | "linked" | "existing_barcode_reused" | "existing_catalog_reused";
  created: boolean;
  linkedBarcode: string | null;
  medicine: Medicine;
}

export interface CatalogImportReport {
  source: string;
  totalRecords: number;
  recordsWithBarcode: number;
  recordsWithoutBarcode: number;
  validBarcodes: number;
  invalidBarcodes: number;
  nonChecksumBarcodes: number;
  duplicateSourceIds: number;
  duplicateBarcodeValues: number;
  recordsSharingDuplicateBarcode: number;
  missingFields: Record<string, number>;
  preparedCount: number;
  dryRun?: boolean;
  upsertedCount?: number;
  modifiedCount?: number;
  matchedCount?: number;
}
