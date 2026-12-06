import type { ActiveShift } from "./shift_interface";
import type { BranchSummary, StaffPermissions } from "./auth_interface";
import type { MedicineDiscountRank, SubscriptionStatus } from "./enums";
import type {
  ForecastAlertLevel,
  ForecastSummaryPayload,
  StockForecastRow,
} from "./inventory_interface";

export interface AdminDashboardPayload {
  owners: { total: number; active: number; inactive: number };
  totalBranches: number;
  subscriptions: {
    active: number;
    grace_period: number;
    expired: number;
    suspended: number;
  };
  cashSubscriptionsCollectedMinor: number;
  cashCollectionsCount: number;
  expiringSoon: Array<{
    subscriptionId: string;
    ownerId?: string | { _id: string; fullName?: string; email?: string };
    planName?: string;
    expiresAt: string;
    effectiveStatus: SubscriptionStatus;
  }>;
  health: {
    database: string;
    uptimeSeconds: number;
    timestamp: string;
  };
}

export interface AdminPlatformAnalyticsPayload {
  planDistribution: Array<{
    code: string;
    name: string;
    total: number;
    active: number;
    grace_period: number;
    expired: number;
    suspended: number;
  }>;
  monthlyTrends: Array<{
    month: string;
    subscriptionsCreated: number;
    cashCollectedMinor: number;
    collectionsCount: number;
  }>;
  upgradeFunnel: {
    byStatus: Record<string, number>;
    totalRequests: number;
    activeCount: number;
    completedCount: number;
    conversionRatePct: number;
  };
  productAdoption: {
    totalTenants: number;
    posActiveTenants: number;
    posAdoptionPct: number;
    inventoryActiveTenants: number;
    inventoryAdoptionPct: number;
    purchasesActiveTenants: number;
    purchasesAdoptionPct: number;
    ocrActiveTenants: number;
    ocrAdoptionPct: number;
    aiPrescriptionTenants: number;
    aiPrescriptionAdoptionPct: number;
    onboardingCompletedTenants: number;
    onboardingCompletionPct: number;
  };
  supportAnalytics: {
    byStatus: Record<string, number>;
    openCount: number;
    resolvedCount: number;
    byCategory: Array<{ category: string; count: number }>;
    avgFirstResponseHours: number | null;
    avgResolutionHours: number | null;
  };
  feedbackAnalytics: {
    byStatus: Record<string, number>;
    total: number;
  };
  generatedAt: string;
}

export interface OwnerDashboardPayload {
  period: {
    period: string;
    from?: string;
    to?: string;
    currency?: string;
    timezone?: string;
  };
  kpis: {
    grossSalesMinor?: number;
    salesDiscountsMinor?: number;
    cashSalesMinor: number;
    cashRefundsMinor?: number;
    netSalesRevenueMinor?: number;
    cogsMinor: number;
    grossProfitMinor: number;
    totalExpensesMinor: number;
    inventoryLossesMinor?: number;
    netProfitMinor: number;
    totalPurchasesMinor: number;
    salesCount: number;
    returnsCount?: number;
    purchasesCount?: number;
    expensesCount?: number;
    totalQuantity: number;
    totalInventoryValueMinor: number;
    totalRetailValueMinor?: number;
    skuCount?: number;
    expiredQuantity?: number;
    expiredValueMinor?: number;
    slowStockQuantity?: number;
    slowStockValueMinor?: number;
    slowSkuCount?: number;
    totalBranches: number;
    activeEmployees: number;
  };
  charts: {
    trends: Array<{
      date: string;
      cashSalesMinor: number;
      grossProfitMinor: number;
      purchasesMinor: number;
      expensesMinor?: number;
      salesCount?: number;
    }>;
    branchComparison: Array<{
      branchId?: string;
      branchName: string;
      cashSalesMinor: number;
      grossProfitMinor: number;
      salesCount?: number;
    }>;
  };
  analytics: {
    topSelling: Array<{
      _id: string;
      name: string;
      quantitySold: number;
      revenueMinor: number;
    }>;
    leastSelling?: Array<{
      _id: string;
      name: string;
      quantitySold: number;
      revenueMinor: number;
    }>;
    lowStockCount: number;
    predictiveAlerts?: {
      counts: ForecastSummaryPayload["counts"];
      lastCalculatedAt: string | null;
      urgentItems: StockForecastRow[];
    };
    expiryCounts?: {
      expired: number;
      within30Days: number;
      within60Days?: number;
      within90Days?: number;
    };
    deadStockCount: number;
    deadStockFrozenCapitalMinor?: number;
    recentDiscrepancies: Array<{
      _id: string;
      employeeId?: { fullName?: string } | null;
      branchId?: { name?: string } | null;
      handedOverAt: string;
      differenceMinor: number;
    }>;
  };
}

export interface StaffDashboardPayload {
  assignedBranches: BranchSummary[];
  selectedBranchId?: string | null;
  currentShift: ActiveShift | null;
  availableMedicinesCount: number;
  permissions?: StaffPermissions;
}

export interface ProfitableMedicineRow {
  medicineId: string;
  brandName: string;
  brandNameAr?: string | null;
  genericName?: string | null;
  concentration?: string | null;
  dosageForm?: string | null;
  isStripBased?: boolean;
  stripsPerPack?: number;
  netUnitsSold: number;
  netRevenueMinor: number;
  netCogsMinor: number;
  grossProfitMinor: number;
  profitMarginPct: number;
  avgSellingPriceMinor: number;
  currentAvailableStock: number;
  purchaseDiscountPct: number | null;
  purchaseDiscountPctBps: number | null;
  medicineRank: MedicineDiscountRank | null;
  salesTrendPct: number | null;
  profitChangePct: number | null;
  previousGrossProfitMinor: number | null;
  forecastAlertLevel?: ForecastAlertLevel | null;
  predictedDaysRemaining?: number | null;
  branchBreakdown?: Array<{
    branchId: string;
    branchName: string;
    netUnitsSold: number;
    netRevenueMinor: number;
    grossProfitMinor: number;
    profitMarginPct: number;
  }>;
}

export interface MedicineProfitabilityPayload {
  period: {
    period: string;
    from: string | null;
    to: string | null;
    previousFrom?: string | null;
    previousTo?: string | null;
    currency: string;
    timezone: string;
  };
  summary: {
    totalNetRevenueMinor: number;
    totalNetCogsMinor: number;
    totalGrossProfitMinor: number;
    overallGrossMarginPct: number;
    totalNetUnitsSold: number;
    medicinesAnalyzed: number;
  };
  topProfitable: ProfitableMedicineRow[];
  bestMargin: {
    minVolumeThreshold: number;
    items: ProfitableMedicineRow[];
  };
  rankDistribution: {
    totalRankedSkus: number;
    unrankedSkus: number;
    tiers: Array<{
      rank: MedicineDiscountRank;
      count: number;
      percentage: number;
    }>;
  };
  profitTrend: Array<{
    date: string;
    netRevenueMinor: number;
    netCogsMinor: number;
    grossProfitMinor: number;
    unitsSold: number;
  }>;
  insights: {
    highProfitHighVolume: ProfitableMedicineRow[];
    highMarginLowVolume: ProfitableMedicineRow[];
    highVolumeLowMargin: ProfitableMedicineRow[];
    diamondSlowMovers: Array<{
      medicineId: string;
      brandName: string;
      brandNameAr?: string | null;
      currentAvailableStock: number;
      netUnitsSold: number;
      purchaseDiscountPct: number | null;
      purchaseDiscountPctBps: number | null;
      medicineRank: MedicineDiscountRank;
    }>;
    profitableLowStock: ProfitableMedicineRow[];
    decliningProfitability: ProfitableMedicineRow[];
  };
}
