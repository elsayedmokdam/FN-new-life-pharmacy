import type {
  BatchStatus,
  MedicineDiscountRank,
  StockAdjustmentType,
  StockMovementType,
  StockStatus,
} from "./enums";
import type { Paginated } from "./api_interface";

export interface StockRow {
  _id: string;
  branchId: string;
  branch?: { _id: string; name: string };
  medicineId: string;
  medicine?: {
    _id: string;
    brandName: string;
    brandNameAr?: string;
    genericName?: string;
    barcode?: string;
    concentration?: string;
    dosageForm?: string;
    unitOfMeasurement?: string;
    isStripBased?: boolean;
    stripsPerPack?: number;
    packagingType?: string;
  };
  availableQuantity: number;
  availableCompletePacks?: number;
  availableLooseStrips?: number;
  isStripBased?: boolean;
  stripsPerPack?: number;
  sellingPriceMinor: number;
  stripSellingPriceMinor?: number;
  weightedAvgCostMinor?: number; // stripped for staff
  inventoryValueMinor?: number; // stripped for staff
  activeWeightedDiscountPctBps?: number | null; // owner-only
  activeDiscountRank?: MedicineDiscountRank | null; // owner-only
  nearestExpiryDate?: string | null;
  lastSoldAt?: string | null;
  minStockThreshold?: number;
  suggestedReorderQty?: number;
  stockStatus: StockStatus;
  updatedAt?: string;
}

export interface BatchRow {
  _id: string;
  branchId?: string;
  branch?: { _id: string; name: string };
  medicineId?: string;
  medicine?: { _id: string; brandName: string; genericName?: string };
  batchNumber: string;
  expiryDate: string;
  originalQuantity: number;
  bonusQuantity?: number;
  remainingQuantity: number;
  remainingCompletePacks?: number;
  remainingLooseStrips?: number;
  isStripBased?: boolean;
  stripsPerPack?: number;
  effectiveUnitCostMinor?: number; // stripped for staff
  remainingValueMinor?: number; // stripped for staff
  sellingPriceSnapshotMinor?: number | null; // owner-only
  purchaseDiscountPctBps?: number | null; // owner-only
  purchaseDiscountRank?: MedicineDiscountRank | null; // owner-only
  status: BatchStatus;
  daysUntilExpiry?: number;
}

export interface StockMovementRow {
  _id: string;
  branchId?: { _id: string; name: string } | null;
  medicineId?: { _id: string; brandName: string } | null;
  type: StockMovementType;
  quantityDelta: number;
  balanceBefore: number;
  balanceAfter: number;
  unitCostMinor?: number;
  reason?: string;
  performedBy?: { _id: string; fullName: string } | null;
  createdAt: string;
}

export interface ExpiryAlertsPayload {
  horizonDays: number;
  counts: {
    expired: number;
    within30Days: number;
    within60Days: number;
    within90Days: number;
  };
  buckets: {
    expired: BatchRow[];
    within30Days: BatchRow[];
    within60Days: BatchRow[];
    within90Days: BatchRow[];
    later?: BatchRow[];
  };
}

export interface DeadStockRow extends StockRow {
  daysWithoutSales: number;
  frozenCapitalMinor: number;
}

export type DeadStockPage = Paginated<DeadStockRow> & {
  thresholdDays: number;
  totalFrozenCapitalMinor: number;
};

export interface CrossBranchAvailabilityItem {
  medicineId: string;
  brandName: string;
  brandNameAr?: string | null;
  genericName?: string;
  barcode?: string;
  concentration?: string;
  dosageForm?: string;
  totalAcrossBranches: number;
  branches: Array<{
    branchId: string;
    branchName: string;
    address?: string;
    phone?: string;
    availableQuantity: number;
    expiredStockQuantity?: number;
    sellingPriceMinor?: number;
    nearestExpiryDate?: string | null;
    stockStatus?: StockStatus | "expired_only";
  }>;
}

export interface StockTransfer {
  _id: string;
  transferNumber: string;
  sourceBranchId?: { _id: string; name: string };
  destinationBranchId?: { _id: string; name: string };
  items: Array<{
    _id?: string;
    medicineId: string;
    medicineNameSnapshot: string;
    quantity: number;
  }>;
  status: "requested" | "approved" | "completed" | "rejected";
  reason?: string | null;
  requestedBy?: { _id: string; fullName: string };
  approvedBy?: { _id: string; fullName: string };
  completedBy?: { _id: string; fullName: string };
  rejectReason?: string | null;
  createdAt?: string;
}

export interface CreateAdjustmentPayload {
  branchId: string;
  medicineId: string;
  batchId?: string;
  adjustmentType: StockAdjustmentType;
  quantityDelta: number;
  unitCostMinor?: number;
  expiryDate?: string;
  batchNumber?: string;
  reason: string;
}

export interface ResetInventoryPayload {
  scope: "branch" | "all_branches" | "medicines";
  branchId?: string;
  medicineIds?: string[];
  confirmText: "RESET INVENTORY";
  password: string;
  reason: string;
}

export interface ResetInventoryResult {
  affectedSkus: number;
  totalUnitsReset: number;
  totalValueResetMinor: number;
}

export type ForecastAlertLevel =
  | "out_of_stock"
  | "critical"
  | "warning"
  | "approaching_low"
  | "normal";

export type ForecastDataQuality =
  | "sufficient"
  | "insufficient_data"
  | "no_demand";

export interface StockForecastRow {
  _id: string;
  branchId: string;
  branch?: { _id: string; name: string };
  medicineId: string;
  medicine?: {
    _id: string;
    brandName: string;
    brandNameAr?: string | null;
    genericName?: string | null;
    barcode?: string | null;
    dosageForm?: string | null;
    concentration?: string | null;
    unitOfMeasurement?: string;
    isStripBased?: boolean;
    stripsPerPack?: number;
  };
  availableSellableStock: number;
  availableCompletePacks?: number;
  availableLooseStrips?: number;
  confirmedIncomingStock: number;
  isStripBased: boolean;
  stripsPerPack: number;
  analysisPeriodDays: number;
  observationAgeDays: number;
  activeSaleDays: number;
  rawNetSoldQty: number;
  adjustedNetSoldQty: number;
  outliersCappedCount: number;
  avgDailySales: number;
  avgMonthlySales: number;
  forecastedDailyDemand: number;
  bucketRates?: {
    recentDaily: number;
    middleDaily: number;
    oldestDaily: number;
    weights: number[];
  } | null;
  predictedDaysRemaining: number | null;
  predictedStockoutDate: string | null;
  urgencyRank: number;
  dataQuality: ForecastDataQuality;
  alertLevel: ForecastAlertLevel;
  alertsEnabled: boolean;
  reorderPointUnits: number;
  safetyStockUnits: number;
  targetStockUnits: number;
  suggestedReorderUnits: number;
  suggestedReorderPacks: number;
  effectiveLeadTimeDays: number;
  leadTimeApproximate: boolean;
  safetyStockDays: number;
  desiredCoverageDays: number;
  calculatedAt: string;
  stale: boolean;
}

export interface ForecastSummaryPayload {
  counts: {
    outOfStock: number;
    critical: number;
    warning: number;
    approachingLow: number;
    normal: number;
    totalAlerts: number;
    insufficientData: number;
    noDemand: number;
    needsReorder: number;
  };
  lastCalculatedAt: string | null;
}

export interface MedicineForecastOverrides {
  analysisPeriodDays?: number | null;
  leadTimeDays?: number | null;
  safetyStockDays?: number | null;
  desiredCoverageDays?: number | null;
  alertsEnabled?: boolean;
}

export interface MedicineForecastDetailPayload {
  branch: { _id: string; name: string };
  medicine: {
    _id: string;
    brandName: string;
    brandNameAr?: string | null;
    genericName?: string | null;
    barcode?: string | null;
    dosageForm?: string | null;
    concentration?: string | null;
    unitOfMeasurement?: string;
    isStripBased?: boolean;
    stripsPerPack?: number;
  };
  forecast: StockForecastRow & {
    lastNotifiedAlertLevel?: ForecastAlertLevel | null;
    lastNotifiedAt?: string | null;
    outlierCapThreshold?: number | null;
  };
  config: {
    effective: {
      analysisPeriodDays: number;
      approachingLowDays: number;
      warningDays: number;
      criticalDays: number;
      weights: number[];
      effectiveLeadTimeDays: number;
      leadTimeApproximate: boolean;
      safetyStockDays: number;
      desiredCoverageDays: number;
      alertsEnabled: boolean;
    };
    medicineOverrides: MedicineForecastOverrides;
    tenantDefaults: {
      analysisPeriodDays: number;
      approachingLowDays: number;
      warningDays: number;
      criticalDays: number;
      defaultLeadTimeDays: number | null;
      defaultSafetyStockDays: number;
      defaultReorderCoverageDays: number;
    };
  };
  weeklyTrend: Array<{
    weekStart: string;
    weekEnd: string;
    rawQty: number;
    adjustedQty: number;
  }>;
  dailyTrend: Array<{
    date: string;
    rawQty: number;
    adjustedQty: number;
    capped: boolean;
  }>;
  batches: Array<{
    _id: string;
    batchNumber: string;
    remainingQuantity: number;
    expiryDate: string;
    status: string;
    isSellable: boolean;
  }>;
}
