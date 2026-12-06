import { AuthRepo } from "./auth/auth.repo";
import { OwnersRepo } from "./owners/owners.repo";
import { SubscriptionsRepo } from "./subscriptions/subscriptions.repo";
import { BranchesRepo } from "./branches/branches.repo";
import { StaffRepo } from "./staff/staff.repo";
import { MedicinesRepo } from "./medicines/medicines.repo";
import { CatalogRepo } from "./catalog/catalog.repo";
import { SuppliersRepo } from "./suppliers/suppliers.repo";
import { CustomersRepo } from "./customers/customers.repo";
import { PurchasesRepo } from "./purchases/purchases.repo";
import { InventoryRepo } from "./inventory/inventory.repo";
import { SalesRepo } from "./sales/sales.repo";
import { PrescriptionsRepo } from "./prescriptions/prescriptions.repo";
import { DeliveryRepo } from "./delivery/delivery.repo";
import { ShiftsRepo } from "./shifts/shifts.repo";
import { DailyClosingRepo } from "./dailyClosing/dailyClosing.repo";
import { ExpensesRepo } from "./expenses/expenses.repo";
import { PayrollRepo } from "./payroll/payroll.repo";
import { DashboardRepo } from "./dashboard/dashboard.repo";
import { ReportsRepo } from "./reports/reports.repo";
import { NotificationsRepo } from "./notifications/notifications.repo";
import { ActivityLogsRepo } from "./activityLogs/activityLogs.repo";
import { WhatsappRepo } from "./whatsapp/whatsapp.repo";
import { SettingsRepo } from "./settings/settings.repo";
import { UpgradeRequestsRepo } from "./upgradeRequests/upgradeRequests.repo";
import { OnboardingRepo } from "./onboarding/onboarding.repo";
import { SupportRepo } from "./support/support.repo";
import { AnnouncementsRepo } from "./announcements/announcements.repo";
import { FeedbackRepo } from "./feedback/feedback.repo";
import { PlatformServicesRepo } from "./platformServices/platformServices.repo";

export const $SERVICE_REPOSITORY = {
  Auth: AuthRepo,
  Owners: OwnersRepo,
  Subscriptions: SubscriptionsRepo,
  Branches: BranchesRepo,
  Staff: StaffRepo,
  Medicines: MedicinesRepo,
  Catalog: CatalogRepo,
  Suppliers: SuppliersRepo,
  Customers: CustomersRepo,
  Purchases: PurchasesRepo,
  Inventory: InventoryRepo,
  Sales: SalesRepo,
  Prescriptions: PrescriptionsRepo,
  Delivery: DeliveryRepo,
  Shifts: ShiftsRepo,
  DailyClosing: DailyClosingRepo,
  Expenses: ExpensesRepo,
  Payroll: PayrollRepo,
  Dashboard: DashboardRepo,
  Reports: ReportsRepo,
  Notifications: NotificationsRepo,
  ActivityLogs: ActivityLogsRepo,
  Whatsapp: WhatsappRepo,
  Settings: SettingsRepo,
  UpgradeRequests: UpgradeRequestsRepo,
  Onboarding: OnboardingRepo,
  Support: SupportRepo,
  Announcements: AnnouncementsRepo,
  Feedback: FeedbackRepo,
  PlatformServices: PlatformServicesRepo,
};

export default $SERVICE_REPOSITORY;
