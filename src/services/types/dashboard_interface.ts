import type { ActiveShift } from "./shift_interface";
import type { BranchSummary, StaffPermissions } from "./auth_interface";
import type { SubscriptionStatus } from "./enums";
import type {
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
