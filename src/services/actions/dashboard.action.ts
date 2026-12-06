"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import type { MedicineDiscountRank, Period } from "../types/enums";

export async function getAdminDashboardAction() {
  return $SERVICE_REPOSITORY.Dashboard.getAdminDashboard();
}

export async function getOwnerDashboardAction(
  params: { period?: Period; from?: string; to?: string; branchId?: string; employeeId?: string } = {},
) {
  return $SERVICE_REPOSITORY.Dashboard.getOwnerDashboard(params);
}

export async function getMedicineProfitabilityAction(
  params: {
    period?: Period;
    from?: string;
    to?: string;
    branchId?: string;
    rank?: MedicineDiscountRank;
    search?: string;
    sortBy?: "grossProfit" | "profitMargin" | "unitsSold" | "netRevenue";
    minMarginUnits?: number;
    topLimit?: number;
  } = {},
) {
  return $SERVICE_REPOSITORY.Dashboard.getMedicineProfitability(params);
}

export async function getStaffDashboardAction(params: { branchId?: string } = {}) {
  return $SERVICE_REPOSITORY.Dashboard.getStaffDashboard(params);
}
