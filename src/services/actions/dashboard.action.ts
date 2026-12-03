"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import type { Period } from "../types/enums";

export async function getAdminDashboardAction() {
  return $SERVICE_REPOSITORY.Dashboard.getAdminDashboard();
}

export async function getOwnerDashboardAction(
  params: { period?: Period; from?: string; to?: string; branchId?: string; employeeId?: string } = {},
) {
  return $SERVICE_REPOSITORY.Dashboard.getOwnerDashboard(params);
}

export async function getStaffDashboardAction(params: { branchId?: string } = {}) {
  return $SERVICE_REPOSITORY.Dashboard.getStaffDashboard(params);
}
