export type WhatsappConnectionStatus =
  | "disconnected"
  | "pending"
  | "connected"
  | "token_expired"
  | "error";

export type WhatsappMessageStatus =
  | "queued"
  | "sent"
  | "delivered"
  | "read"
  | "failed"
  | "received";

export type WhatsappEventType =
  | "sales_invoice_confirmation"
  | "delivery_order_created"
  | "delivery_status_update"
  | "pending_delivery_update"
  | "customer_notification"
  | "dead_stock_digest"
  | "subscription_alert"
  | "test_message"
  | "inbound_message";

export const CONFIGURABLE_WHATSAPP_EVENTS: WhatsappEventType[] = [
  "sales_invoice_confirmation",
  "delivery_order_created",
  "delivery_status_update",
  "pending_delivery_update",
  "customer_notification",
  "dead_stock_digest",
];

export interface WhatsappTemplateConfig {
  eventType: WhatsappEventType;
  templateName: string;
  languageCode: string;
  category: "UTILITY" | "MARKETING" | "AUTHENTICATION";
  enabled: boolean;
}

export interface MetaTemplateSummary {
  name: string;
  language: string;
  category: string;
  status: string;
}

export interface WhatsappIntegrationState {
  _id?: string;
  tenantId?: string;
  connected: boolean;
  provider: "meta";
  connectionStatus: WhatsappConnectionStatus;
  wabaId: string | null;
  phoneNumberId: string | null;
  displayPhoneNumber: string;
  verifiedName: string;
  qualityRating: string;
  webhookSubscribed: boolean;
  connectedAt: string | null;
  disconnectedAt: string | null;
  lastVerifiedAt: string | null;
  tokenExpiresAt: string | null;
  lastError: string;
  lastErrorCode: string;
  lastErrorAt: string | null;
  templates: WhatsappTemplateConfig[];
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface WhatsappEmbeddedSignupConfig {
  configured: boolean;
  appId: string;
  configId: string;
  graphApiVersion: string;
  missingConfig: string[];
  state?: string;
  stateExpiresAt?: string;
}

export interface WhatsappDeliveryStats {
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  total: number;
}

export interface TenantWhatsappConnectionPayload {
  integration: WhatsappIntegrationState;
  embeddedSignup: WhatsappEmbeddedSignupConfig;
  deliveryStats: WhatsappDeliveryStats;
}

export interface WhatsappMessageLogItem {
  _id: string;
  direction: "outbound" | "inbound";
  phoneNumberId: string | null;
  metaMessageId: string | null;
  recipientPhone: string;
  eventType: string;
  messageType: "template" | "text" | "other";
  templateName: string;
  languageCode: string;
  bodyPreview: string;
  status: WhatsappMessageStatus;
  errorCode: string;
  errorMessage: string;
  createdAt: string;
}

export interface AdminWhatsappOverviewItem extends WhatsappIntegrationState {
  ownerName: string;
  ownerEmail: string;
  pharmacyName: string;
  deliveryStats: WhatsappDeliveryStats;
}

export interface AdminWhatsappOverviewPayload {
  summary: {
    totalOwners: number;
    connectedPharmacies: number;
    disconnectedPharmacies: number;
    failedIntegrations: number;
    expiredTokens: number;
    messageStats: WhatsappDeliveryStats;
    embeddedSignupConfigured: boolean;
  };
  items: AdminWhatsappOverviewItem[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
