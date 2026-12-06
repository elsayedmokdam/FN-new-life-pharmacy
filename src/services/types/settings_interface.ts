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

export interface PlatformContactPhoneChannel {
  value: string;
  normalized: string | null;
  href: string | null;
}

export interface PlatformContactWhatsappChannel {
  value: string;
  digits: string;
  defaultMessage?: string | null;
  defaultMessageAr?: string | null;
  href: string | null;
  hrefAr: string | null;
}

export interface PlatformContactEmailChannel {
  value: string;
  href: string | null;
}

export interface PlatformContactDepartmentChannel {
  name?: string | null;
  phone?: string | null;
  phoneHref?: string | null;
  email?: string | null;
  emailHref?: string | null;
  whatsapp?: string | null;
  whatsappDigits?: string | null;
  whatsappHref?: string | null;
}

export interface PlatformContactUrlChannel {
  value: string;
  href: string;
}

export interface PublicPlatformContact {
  platformDisplayName?: string | null;
  platformDisplayNameAr?: string | null;
  workingHours?: string | null;
  workingHoursAr?: string | null;
  availabilityMessage?: string | null;
  availabilityMessageAr?: string | null;
  welcomeMessage?: string | null;
  welcomeMessageAr?: string | null;
  showOnSignInPage: boolean;
  hasAnyChannel: boolean;
  channels: {
    primaryPhone?: PlatformContactPhoneChannel;
    secondaryPhone?: PlatformContactPhoneChannel;
    whatsapp?: PlatformContactWhatsappChannel;
    supportEmail?: PlatformContactEmailChannel;
    sales?: PlatformContactDepartmentChannel;
    technicalSupport?: PlatformContactDepartmentChannel;
    website?: PlatformContactUrlChannel;
    supportUrl?: PlatformContactUrlChannel;
  };
}

export interface AdminPlatformContact {
  platformDisplayName?: string | null;
  platformDisplayNameAr?: string | null;
  primaryPhone?: string | null;
  primaryPhoneNormalized?: string | null;
  primaryPhoneEnabled: boolean;
  secondaryPhone?: string | null;
  secondaryPhoneNormalized?: string | null;
  secondaryPhoneEnabled: boolean;
  whatsappNumber?: string | null;
  whatsappDigits?: string | null;
  whatsappEnabled: boolean;
  whatsappDefaultMessage?: string | null;
  whatsappDefaultMessageAr?: string | null;
  supportEmail?: string | null;
  supportEmailEnabled: boolean;
  salesContactName?: string | null;
  salesPhone?: string | null;
  salesEmail?: string | null;
  salesWhatsapp?: string | null;
  salesWhatsappDigits?: string | null;
  salesContactEnabled: boolean;
  technicalSupportName?: string | null;
  technicalSupportPhone?: string | null;
  technicalSupportEmail?: string | null;
  technicalSupportWhatsapp?: string | null;
  technicalSupportWhatsappDigits?: string | null;
  technicalSupportEnabled: boolean;
  workingHours?: string | null;
  workingHoursAr?: string | null;
  availabilityMessage?: string | null;
  availabilityMessageAr?: string | null;
  websiteUrl?: string | null;
  websiteUrlEnabled: boolean;
  supportUrl?: string | null;
  supportUrlEnabled: boolean;
  welcomeMessage?: string | null;
  welcomeMessageAr?: string | null;
  showOnSignInPage: boolean;
  publicPreview?: PublicPlatformContact;
}

export type UpdatePlatformContactPayload = Partial<
  Omit<
    AdminPlatformContact,
    | "primaryPhoneNormalized"
    | "secondaryPhoneNormalized"
    | "whatsappDigits"
    | "salesWhatsappDigits"
    | "technicalSupportWhatsappDigits"
    | "publicPreview"
  >
>;
