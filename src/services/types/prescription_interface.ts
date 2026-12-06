import type {
  PrescriptionItemMatchStatus,
  PrescriptionScanStatus,
  SaleUnit,
} from "./enums";
import type { FefoBatchSummary } from "./medicine_interface";

export interface PrescriptionConfidenceText {
  value: string | null;
  confidence: number;
}

export interface PrescriptionExtractedHeader {
  patientName: PrescriptionConfidenceText;
  doctorName: PrescriptionConfidenceText;
  prescriptionDate: PrescriptionConfidenceText;
  notes: PrescriptionConfidenceText;
}

export interface PrescriptionReviewedHeader {
  patientName: string | null;
  doctorName: string | null;
  prescriptionDate: string | null;
  notes: string | null;
}

export interface PrescriptionCandidate {
  medicineId: string;
  brandName: string;
  brandNameAr?: string | null;
  genericName?: string | null;
  activeIngredient?: string | null;
  concentration?: string | null;
  dosageForm?: string | null;
  barcode?: string | null;
  isStripBased: boolean;
  stripsPerPack: number;
  sellingPriceMinor: number;
  stripSellingPriceMinor?: number | null;
  availableQuantity: number;
  score: number;
  matchReasons: string[];
  mismatchWarnings: string[];
}

export interface PrescriptionAiExtractedLine {
  originalText: string;
  recognizedName: string | null;
  activeIngredient: string | null;
  strength: string | null;
  dosageForm: string | null;
  quantity: number | null;
  dosageInstructions: string | null;
  frequency: string | null;
  duration: string | null;
  additionalInstructions: string | null;
  missingFields: string[];
  confidence: number;
}

export interface PrescriptionScanLine {
  lineId: string;
  aiExtracted: PrescriptionAiExtractedLine;
  pharmacistEdited: boolean;
  editedFields: string[];
  editedMedicineName?: string | null;
  editedDosageInstructions?: string | null;
  selectedMedicineId: string | null;
  approvedQuantity: number | null;
  approvedSaleUnit: SaleUnit;
  approvedForInvoice: boolean;
  matchStatus: PrescriptionItemMatchStatus;
  matchConfidence: number;
  mismatchWarnings: string[];
  candidates: PrescriptionCandidate[];
}

export interface PrescriptionScanRecord {
  _id: string;
  branchId: string;
  fileId: string | null;
  provider: string;
  status: PrescriptionScanStatus;
  extractedHeader: PrescriptionExtractedHeader;
  reviewedHeader: PrescriptionReviewedHeader;
  items: PrescriptionScanLine[];
  overallConfidence: number;
  warnings: string[];
  salesInvoiceId?: string | null;
  createdAt?: string;
}

export interface ConfirmedPrescriptionPosItem {
  lineId: string;
  medicineId: string;
  brandName: string;
  brandNameAr?: string | null;
  genericName?: string | null;
  barcode?: string | null;
  concentration?: string | null;
  dosageForm?: string | null;
  unitOfMeasurement?: string;
  isStripBased: boolean;
  stripsPerPack: number;
  saleUnit: SaleUnit;
  saleQuantity: number;
  requestedBaseUnits: number;
  sellingPriceMinor: number;
  stripSellingPriceMinor?: number | null;
  availableQuantity: number;
  expiredStockQuantity?: number;
  eligibleBatches?: FefoBatchSummary[];
  nearestEligibleBatch?: FefoBatchSummary | null;
  daysUntilExpiry?: number | null;
  isNearExpiry?: boolean;
  nearExpiryThresholdDays?: number;
  dosageInstructions?: string | null;
}

export interface ConfirmPrescriptionPayload {
  prescriptionScanId: string;
  branchId: string;
  status: PrescriptionScanStatus;
  posItems: ConfirmedPrescriptionPosItem[];
  inventoryDeducted: false;
  invoiceCreated: false;
}
