import type { LocaleCode, ThemeMode, WhatsappFrequency } from "./enums";

export interface BusinessSettings {
  businessName: string;
  businessPhone?: string;
  businessAddress?: string;
  currency: string;
  timezone: string;
  weekStartDay?: number;
  defaultLanguage?: LocaleCode;
  defaultTheme?: ThemeMode;
  receiptHeader?: string;
  receiptFooter?: string;
}

export interface InventorySettings {
  defaultMinStockThreshold: number;
  slowStockDays: number;
  expiryAlertDays?: number[];
  costPolicy?: string;
  defaultMaxDiscountBps?: number;
  allowAnonymousReturns?: boolean;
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
  whatsappEnabled: boolean;
  whatsappPhone?: string;
  whatsappFrequency: WhatsappFrequency;
  whatsappDeadStockEnabled: boolean;
  whatsappInventoryAlertsEnabled: boolean;
  whatsappSubscriptionAlertsEnabled?: boolean;
}
