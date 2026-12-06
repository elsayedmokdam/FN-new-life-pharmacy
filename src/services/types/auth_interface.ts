import type {
  BranchStatus,
  LocaleCode,
  RoleType,
  SubscriptionStatus,
  ThemeMode,
  UserStatus,
} from "./enums";
import type { PharmacyProfile } from "./settings_interface";

export interface StaffPermissions {
  // Legacy core flags (100% backward compatible)
  canProcessReturns: boolean;
  canApplyDiscounts: boolean;
  maxDiscountBps: number;
  canApprovePurchases: boolean;
  canRecordDrawerExpenses: boolean;
  canPerformStockAdjustments: boolean;

  // Purchasing
  canViewPurchases?: boolean;
  canCreatePurchases?: boolean;
  canUsePurchaseOcr?: boolean;
  canUsePurchaseScanner?: boolean;
  canEditPurchases?: boolean;
  canRejectPurchases?: boolean;
  canCreatePurchaseReturns?: boolean;
  canApprovePurchaseReturns?: boolean;

  // Sales & POS
  canAccessPos?: boolean;
  canCreateSales?: boolean;
  canUseAiPrescriptionScanner?: boolean;
  canRecordMultiMethodPayments?: boolean;
  canApproveDiscounts?: boolean;
  canApproveReturns?: boolean;
  canViewSalesHistory?: boolean;
  canManageDeliveryInvoices?: boolean;
  canReconcileDeliveryCash?: boolean;
  canCancelDeliveryInvoices?: boolean;

  // Medicines
  canViewMedicines?: boolean;
  canViewReferenceCatalog?: boolean;
  canCreateMedicines?: boolean;
  canEditMedicines?: boolean;
  canRegisterBarcodes?: boolean;
  canImportCatalog?: boolean;
  canVerifyMedicines?: boolean;

  // Inventory
  canViewInventory?: boolean;
  canViewBatches?: boolean;
  canViewStockAlerts?: boolean;
  canRequestTransfers?: boolean;
  canApproveTransfers?: boolean;

  // Customers
  canViewCustomers?: boolean;
  canCreateCustomers?: boolean;
  canEditCustomers?: boolean;
  canViewCustomerHistory?: boolean;
  canViewCustomerBalances?: boolean;
  canViewCustomerLedger?: boolean;
  canRecordCustomerCollections?: boolean;

  // Branches
  canSearchCrossBranch?: boolean;
  canManageTransfers?: boolean;

  // Financial & Reports
  canViewSalesReports?: boolean;
  canViewPurchaseReports?: boolean;
  canViewProfitReports?: boolean;
  canViewRefunds?: boolean;
  canViewSupplierCredits?: boolean;
  canExportReports?: boolean;
  canPerformDailyClosing?: boolean;
  canViewDailyFinancialReports?: boolean;
  canReopenDailyClosing?: boolean;

  // Admin
  canManageSettings?: boolean;
  canManageDeliveryPersonnel?: boolean;
  canManageShiftSchedules?: boolean;
  canRecordSupplierPayments?: boolean;
  canViewSupplierLedger?: boolean;
  canViewNearExpiryAlerts?: boolean;
}

export interface UserPreferences {
  language: LocaleCode;
  theme: ThemeMode;
}

export interface PublicUser {
  _id: string;
  fullName: string;
  email: string;
  phone?: string;
  role: RoleType;
  ownerId?: string | null;
  status: UserStatus;
  permissions?: StaffPermissions;
  preferences?: UserPreferences;
  mfaEnabled?: boolean;
  lastLoginAt?: string;
}

export interface BranchSummary {
  _id: string;
  name: string;
  address?: string;
  phone?: string;
  status: BranchStatus;
  staffCount?: number;
  receiptHeader?: string;
  receiptFooter?: string;
  hasOpenShift?: boolean;
  activeShift?: {
    _id: string;
    employeeName?: string;
    openedAt: string;
  } | null;
}

export interface SubscriptionFeatures {
  ocr: boolean;
  whatsapp: boolean;
  multiBranchAnalytics: boolean;
  inventoryForecasting?: boolean;
  aiPrescriptionScanner?: boolean;
  medicineProfitabilityAnalytics?: boolean;
}

export interface SubscriptionSummary {
  status: SubscriptionStatus;
  planName?: string;
  expiresAt: string;
  graceEndsAt?: string;
  features?: SubscriptionFeatures;
  monthlyPrescriptionAiQuota?: number;
  prescriptionAiUsedThisMonth?: number;
}

export interface WorkspaceCatalogItem {
  key: string;
  category: string;
  requiredFeature: string | null;
}

export interface WorkspaceVisibility {
  hiddenNavSections: string[];
  hiddenDashboardWidgets: string[];
  navOrder: string[];
  updatedAt?: string | null;
}

export interface WorkspaceVisibilityPayload {
  workspaceVisibility: WorkspaceVisibility;
  catalog: {
    essentialNavKeys: string[];
    navSections: WorkspaceCatalogItem[];
    dashboardWidgets: WorkspaceCatalogItem[];
  };
}

export interface MePayload {
  user: PublicUser;
  redirectTo: string;
  branches: BranchSummary[];
  subscription: SubscriptionSummary | null;
  pharmacyProfile?: PharmacyProfile | null;
  workspaceVisibility?: WorkspaceVisibility | null;
}

export interface LoginSuccessPayload {
  mfaRequired: false;
  access_token: string;
  expiresAt: string;
  user: PublicUser;
  redirectTo: string;
}

export interface OtpChallengePayload {
  mfaRequired: true;
  challengeId: string;
  email: string;
  expiresInSeconds: number;
  resendAvailableInSeconds: number;
}

export type LoginResponsePayload = LoginSuccessPayload | OtpChallengePayload;

export interface ForgotPasswordPayload {
  challengeId: string;
}

export interface VerifyPasswordResetOtpPayload {
  challengeId: string;
  resetToken: string;
  expiresInSeconds: number;
}

export interface UpdateProfilePayload {
  fullName?: string;
  phone?: string;
  mfaEnabled?: boolean;
  preferences?: {
    language?: LocaleCode;
    theme?: ThemeMode;
  };
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ActiveSessionItem {
  _id: string;
  userId: string;
  expiresAt: string;
  lastActivityAt?: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
  isCurrent: boolean;
}

export interface LoginHistoryItem {
  _id: string;
  email: string;
  success: boolean;
  reason?: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
}
