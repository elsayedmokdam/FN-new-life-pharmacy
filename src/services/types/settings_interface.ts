import type { LocaleCode, ThemeMode, WhatsappFrequency } from "./enums";

export interface PharmacySocialLinks {
  facebook?: string | null;
  instagram?: string | null;
  whatsapp?: string | null;
}

export interface PharmacyProfile {
  displayName: string;
  businessName: string;
  commercialName?: string | null;
  primaryPhone?: string | null;
  businessPhone?: string | null;
  alternativePhone?: string | null;
  email?: string | null;
  businessEmail?: string | null;
  address?: string | null;
  businessAddress?: string | null;
  taxRegistrationNumber?: string | null;
  commercialRegistrationNumber?: string | null;
  website?: string | null;
  socialLinks?: PharmacySocialLinks;
  receiptHeader?: string | null;
  receiptFooter?: string | null;
  additionalNotes?: string | null;
  currency: string;
  timezone: string;
  weekStartDay?: number;
  defaultLanguage?: LocaleCode;
  defaultTheme?: ThemeMode;
  shiftLateGraceMinutes?: number;
  logoFileId?: string | null;
  logoUrl?: string | null;
  logoUpdatedAt?: string | null;
}

export interface UpdatePharmacyProfilePayload {
  displayName: string;
  commercialName?: string | null;
  primaryPhone?: string | null;
  alternativePhone?: string | null;
  email?: string | null;
  address?: string | null;
  taxRegistrationNumber?: string | null;
  commercialRegistrationNumber?: string | null;
  website?: string | null;
  socialLinks?: PharmacySocialLinks;
  receiptHeader?: string | null;
  receiptFooter?: string | null;
  additionalNotes?: string | null;
}

export interface BusinessSettings {
  businessName: string;
  displayName?: string;
  businessPhone?: string | null;
  businessAddress?: string | null;
  currency: string;
  timezone: string;
  weekStartDay?: number;
  defaultLanguage?: LocaleCode;
  defaultTheme?: ThemeMode;
  receiptHeader?: string | null;
  receiptFooter?: string | null;
  shiftLateGraceMinutes?: number;
}

export interface ForecastingSettings {
  analysisPeriodDays?: number;
  approachingLowDays?: number;
  warningDays?: number;
  criticalDays?: number;
  weights?: number[];
  defaultLeadTimeDays?: number | null;
  defaultSafetyStockDays?: number;
  defaultReorderCoverageDays?: number;
}

export interface InventorySettings {
  defaultMinStockThreshold?: number;
  slowStockDays: number;
  expiryAlertDays?: number[];
  posNearExpiryAlertDays?: number;
  costPolicy?: string;
  defaultMaxDiscountBps?: number;
  allowAnonymousReturns?: boolean;
  forecasting?: ForecastingSettings;
}

export interface PlatformSettings {
  businessName: string;
  currency: string;
  timezone?: string;
  defaultLanguage?: LocaleCode;
  defaultTheme?: ThemeMode;
  subscriptionGraceDays: number;
  ocrGloballyEnabled: boolean;
  whatsappGloballyEnabled: boolean;
}

export interface WhatsappSettings {
  inAppEnabled?: boolean;
  lowStockAlerts?: boolean;
  expiryAlerts?: boolean;
  deadStockAlerts?: boolean;
  handoverDiscrepancyAlerts?: boolean;
  subscriptionAlerts?: boolean;
  shiftLateAlerts?: boolean;
  deliveryAlerts?: boolean;
  payrollApprovalAlerts?: boolean;
  whatsappEnabled: boolean;
  whatsappPhone?: string;
  whatsappFrequency: WhatsappFrequency;
  whatsappDeadStockEnabled: boolean;
  whatsappInventoryAlertsEnabled: boolean;
  whatsappSubscriptionAlertsEnabled?: boolean;
}
