export type PlatformServiceCategory =
  | "hardware_equipment"
  | "installation_maintenance"
  | "printing_branding"
  | "digital_services"
  | "training_consulting"
  | "other_services";

export type PlatformServicePricingMode =
  | "fixed"
  | "starting_from"
  | "price_range"
  | "custom_quotation"
  | "free";

export type PlatformServicePlacement =
  | "owner_dashboard"
  | "owner_services_page"
  | "owner_sidebar"
  | "owner_login_page"
  | "owner_settings"
  | "owner_subscription";

export type ServiceRequestStatus =
  | "new_request"
  | "under_review"
  | "contacted"
  | "quotation_sent"
  | "approved"
  | "in_progress"
  | "on_hold"
  | "completed"
  | "rejected"
  | "cancelled";

export type ServiceRequestSource = "authenticated_owner" | "public_lead";

export interface PlatformServiceItem {
  _id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  shortDescriptionEn: string;
  shortDescriptionAr: string;
  detailedDescriptionEn?: string;
  detailedDescriptionAr?: string;
  category: PlatformServiceCategory;
  pricingMode: PlatformServicePricingMode;
  priceMinor: number | null;
  minPriceMinor: number | null;
  maxPriceMinor: number | null;
  currency: string;
  estimatedDeliveryEn?: string;
  estimatedDeliveryAr?: string;
  requirementsEn?: string;
  requirementsAr?: string;
  contactDeliveryInfoEn?: string;
  contactDeliveryInfoAr?: string;
  imageFileId: string | null;
  isActive?: boolean;
  isPublished?: boolean;
  isArchived?: boolean;
  archivedAt?: string | null;
  displayPlacements: PlatformServicePlacement[];
  allowQuantity: boolean;
  isFeatured: boolean;
  sortOrder: number;
  requestsCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ServiceSnapshot {
  nameEn: string;
  nameAr: string;
  shortDescriptionEn?: string;
  shortDescriptionAr?: string;
  category: PlatformServiceCategory;
  pricingMode: PlatformServicePricingMode;
  priceMinor: number | null;
  minPriceMinor: number | null;
  maxPriceMinor: number | null;
  currency: string;
  estimatedDeliveryEn?: string;
  estimatedDeliveryAr?: string;
}

export interface ServiceRequestLine {
  _id?: string;
  serviceId: string;
  quantity: number;
  notes?: string;
  serviceSnapshot: ServiceSnapshot;
}

export interface ServiceRequestActivity {
  _id?: string;
  action: string;
  fromStatus?: ServiceRequestStatus | null;
  toStatus?: ServiceRequestStatus | null;
  message?: string;
  isInternal?: boolean;
  actorId?: string | null;
  actorName?: string;
  actorRole?: string | null;
  attachmentFileIds?: string[];
  createdAt: string;
}

export interface ServiceRequestInternalNote {
  _id: string;
  note: string;
  createdBy: string;
  createdByName?: string;
  createdAt: string;
}

export interface OwnerServiceRequest {
  _id: string;
  requestNumber: string;
  source: ServiceRequestSource;
  ownerNameSnapshot: string;
  pharmacyNameSnapshot: string;
  branchId: string | null;
  branchNameSnapshot?: string;
  branchAddressSnapshot?: string;
  items: ServiceRequestLine[];
  address?: string;
  alternativePhone?: string;
  preferredContactTime?: string;
  additionalDetails?: string;
  attachmentFileIds: string[];
  status: ServiceRequestStatus;
  canCancel: boolean;
  quotedPriceMinor: number | null;
  quotationNotes?: string;
  quotationSharedAt?: string | null;
  finalAgreedPriceMinor: number | null;
  expectedCompletionDate?: string | null;
  needsOwnerInfo: boolean;
  infoRequestMessage?: string;
  rejectionReason?: string;
  cancellationReason?: string;
  completedAt?: string | null;
  cancelledAt?: string | null;
  activities: ServiceRequestActivity[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminServiceRequest extends OwnerServiceRequest {
  ownerId?: { _id: string; fullName: string; email?: string; phone?: string } | string | null;
  ownerEmailSnapshot?: string;
  ownerPhoneSnapshot?: string;
  leadContactName?: string;
  leadPhone?: string;
  leadEmail?: string;
  leadPharmacyName?: string;
  leadLocation?: string;
  leadVerifiedAt?: string | null;
  leadLinkedBy?: { _id: string; fullName: string } | null;
  assignedAdminId?: { _id: string; fullName: string; email?: string } | null;
  followUpDate?: string | null;
  communicationOutcome?: string;
  internalNotes: ServiceRequestInternalNote[];
}

export interface AdminServiceRequestsSummary {
  total: number;
  publicLeads: number;
  byStatus: Record<string, number>;
}

export interface PublicLeadPayload {
  items: Array<{ serviceId: string; quantity?: number; notes?: string }>;
  contactName: string;
  phone: string;
  email?: string;
  pharmacyName: string;
  location: string;
  preferredContactTime?: string;
  additionalDetails?: string;
  website?: string;
}

export interface AdminUpdateServiceRequestPayload {
  status?: ServiceRequestStatus;
  assignedAdminId?: string | null;
  quotedPriceMinor?: number | null;
  quotationNotes?: string;
  shareQuotation?: boolean;
  finalAgreedPriceMinor?: number | null;
  expectedCompletionDate?: string | null;
  followUpDate?: string | null;
  communicationOutcome?: string;
  ownerVisibleMessage?: string;
  requestAdditionalInfo?: boolean;
  infoRequestMessage?: string;
  rejectionReason?: string;
  cancellationReason?: string;
}
