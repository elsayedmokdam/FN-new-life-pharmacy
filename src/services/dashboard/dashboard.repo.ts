import { getAdminDashboardService } from "./getAdminDashboard.service";
import { getOwnerDashboardService } from "./getOwnerDashboard.service";
import { getStaffDashboardService } from "./getStaffDashboard.service";

export const DashboardRepo = {
  getAdminDashboard: getAdminDashboardService,
  getOwnerDashboard: getOwnerDashboardService,
  getStaffDashboard: getStaffDashboardService,
};
