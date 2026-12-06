import { getAdminDashboardService } from "./getAdminDashboard.service";
import { getAdminAnalyticsService } from "./getAdminAnalytics.service";
import { getOwnerDashboardService } from "./getOwnerDashboard.service";
import { getStaffDashboardService } from "./getStaffDashboard.service";
import { getMedicineProfitabilityService } from "./getMedicineProfitability.service";

export const DashboardRepo = {
  getAdminDashboard: getAdminDashboardService,
  getAdminAnalytics: getAdminAnalyticsService,
  getOwnerDashboard: getOwnerDashboardService,
  getStaffDashboard: getStaffDashboardService,
  getMedicineProfitability: getMedicineProfitabilityService,
};
