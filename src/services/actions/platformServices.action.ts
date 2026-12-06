"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import type { ListParams } from "../types/api_interface";
import type {
  AdminUpdateServiceRequestPayload,
  PlatformServiceCategory,
  PlatformServicePlacement,
  PublicLeadPayload,
} from "../types/platformService_interface";

export async function getPublicServicesAction(
  params: { category?: PlatformServiceCategory } = {},
) {
  return $SERVICE_REPOSITORY.PlatformServices.getPublicServices(params);
}

export async function createPublicServiceLeadAction(
  payload: PublicLeadPayload,
) {
  return $SERVICE_REPOSITORY.PlatformServices.createPublicLead(payload);
}

export async function getOwnerServicesCatalogAction(
  params: ListParams & {
    category?: PlatformServiceCategory;
    placement?: PlatformServicePlacement;
  } = {},
) {
  return $SERVICE_REPOSITORY.PlatformServices.getOwnerCatalog(params);
}

export async function getOwnerServiceRequestsAction(
  params: ListParams & { status?: string } = {},
) {
  return $SERVICE_REPOSITORY.PlatformServices.getOwnerRequests(params);
}

export async function getOwnerServiceRequestByIdAction(id: string) {
  return $SERVICE_REPOSITORY.PlatformServices.getOwnerRequestById(id);
}

export async function createOwnerServiceRequestAction(formData: FormData) {
  return $SERVICE_REPOSITORY.PlatformServices.createOwnerRequest(formData);
}

export async function cancelOwnerServiceRequestAction(
  id: string,
  reason: string,
) {
  return $SERVICE_REPOSITORY.PlatformServices.cancelOwnerRequest(id, reason);
}

export async function submitOwnerServiceAdditionalInfoAction(
  id: string,
  formData: FormData,
) {
  return $SERVICE_REPOSITORY.PlatformServices.submitOwnerInfo(id, formData);
}

export async function adminGetServicesAction(
  params: ListParams & {
    category?: string;
    placement?: string;
    isActive?: "true" | "false";
    isPublished?: "true" | "false";
    includeArchived?: "true" | "false";
  } = {},
) {
  return $SERVICE_REPOSITORY.PlatformServices.adminGetServices(params);
}

export async function adminCreateServiceAction(formData: FormData) {
  return $SERVICE_REPOSITORY.PlatformServices.adminCreateService(formData);
}

export async function adminUpdateServiceAction(id: string, formData: FormData) {
  return $SERVICE_REPOSITORY.PlatformServices.adminUpdateService(id, formData);
}

export async function adminDeleteOrArchiveServiceAction(id: string) {
  return $SERVICE_REPOSITORY.PlatformServices.adminDeleteOrArchiveService(id);
}

export async function adminListSuperAdminsAction() {
  return $SERVICE_REPOSITORY.PlatformServices.adminListSuperAdmins();
}

export async function adminGetServiceRequestsAction(
  params: ListParams & {
    status?: string;
    source?: string;
    category?: string;
    assignedAdminId?: string;
    ownerId?: string;
    needsFollowUp?: "true" | "false";
  } = {},
) {
  return $SERVICE_REPOSITORY.PlatformServices.adminGetRequests(params);
}

export async function adminGetServiceRequestByIdAction(id: string) {
  return $SERVICE_REPOSITORY.PlatformServices.adminGetRequestById(id);
}

export async function adminUpdateServiceRequestAction(
  id: string,
  payload: AdminUpdateServiceRequestPayload,
) {
  return $SERVICE_REPOSITORY.PlatformServices.adminUpdateRequest(id, payload);
}

export async function adminAddInternalNoteAction(id: string, note: string) {
  return $SERVICE_REPOSITORY.PlatformServices.adminAddInternalNote(id, note);
}

export async function adminLinkPublicLeadAction(
  id: string,
  payload: { ownerId: string; branchId?: string },
) {
  return $SERVICE_REPOSITORY.PlatformServices.adminLinkLead(id, payload);
}
