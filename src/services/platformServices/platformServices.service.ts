import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type {
  AdminServiceRequest,
  AdminServiceRequestsSummary,
  AdminUpdateServiceRequestPayload,
  OwnerServiceRequest,
  PlatformServiceCategory,
  PlatformServiceItem,
  PlatformServicePlacement,
  PublicLeadPayload,
} from "../types/platformService_interface";

/* ---------------- PUBLIC (UNAUTHENTICATED) ---------------- */

export const getPublicServicesService = async (
  params: { category?: PlatformServiceCategory } = {},
): Promise<HttpResult<ApiResponse<PlatformServiceItem[]>>> => {
  const qs = toQuery(params);
  return httpClient.get<ApiResponse<PlatformServiceItem[]>>(
    `${BASE_URL}/platform-services/public${qs}`,
  );
};

export const createPublicServiceLeadService = async (
  payload: PublicLeadPayload,
): Promise<
  HttpResult<
    ApiResponse<{
      requestNumber: string;
      status: string;
      source: string;
      createdAt: string;
    }>
  >
> => {
  return httpClient.post<
    ApiResponse<{
      requestNumber: string;
      status: string;
      source: string;
      createdAt: string;
    }>
  >(`${BASE_URL}/platform-services/public/leads`, payload);
};

/* ---------------- OWNER-ONLY ---------------- */

export const getOwnerServicesCatalogService = async (
  params: ListParams & {
    category?: PlatformServiceCategory;
    placement?: PlatformServicePlacement;
  } = {},
): Promise<HttpResult<ApiResponse<Paginated<PlatformServiceItem>>>> => {
  const token = await getAccessToken();
  const qs = toQuery(params);
  return httpClient.get<ApiResponse<Paginated<PlatformServiceItem>>>(
    `${BASE_URL}/platform-services/owner/catalog${qs}`,
    { requiredAuthToken: true, token },
  );
};

export const getOwnerServiceRequestsService = async (
  params: ListParams & { status?: string } = {},
): Promise<HttpResult<ApiResponse<Paginated<OwnerServiceRequest>>>> => {
  const token = await getAccessToken();
  const qs = toQuery(params);
  return httpClient.get<ApiResponse<Paginated<OwnerServiceRequest>>>(
    `${BASE_URL}/platform-services/owner/requests${qs}`,
    { requiredAuthToken: true, token },
  );
};

export const getOwnerServiceRequestByIdService = async (
  id: string,
): Promise<HttpResult<ApiResponse<OwnerServiceRequest>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<OwnerServiceRequest>>(
    `${BASE_URL}/platform-services/owner/requests/${id}`,
    { requiredAuthToken: true, token },
  );
};

export const createOwnerServiceRequestService = async (
  formData: FormData,
): Promise<HttpResult<ApiResponse<OwnerServiceRequest>>> => {
  const token = await getAccessToken();
  return httpClient.postForm<ApiResponse<OwnerServiceRequest>>(
    `${BASE_URL}/platform-services/owner/requests`,
    formData,
    { requiredAuthToken: true, token },
  );
};

export const cancelOwnerServiceRequestService = async (
  id: string,
  reason: string,
): Promise<HttpResult<ApiResponse<OwnerServiceRequest>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<OwnerServiceRequest>>(
    `${BASE_URL}/platform-services/owner/requests/${id}/cancel`,
    { reason },
    { requiredAuthToken: true, token },
  );
};

export const submitOwnerServiceAdditionalInfoService = async (
  id: string,
  formData: FormData,
): Promise<HttpResult<ApiResponse<OwnerServiceRequest>>> => {
  const token = await getAccessToken();
  return httpClient.postForm<ApiResponse<OwnerServiceRequest>>(
    `${BASE_URL}/platform-services/owner/requests/${id}/info`,
    formData,
    { requiredAuthToken: true, token },
  );
};

/* ---------------- SUPER ADMIN ---------------- */

export const adminGetServicesService = async (
  params: ListParams & {
    category?: string;
    placement?: string;
    isActive?: "true" | "false";
    isPublished?: "true" | "false";
    includeArchived?: "true" | "false";
  } = {},
): Promise<HttpResult<ApiResponse<Paginated<PlatformServiceItem>>>> => {
  const token = await getAccessToken();
  const qs = toQuery(params);
  return httpClient.get<ApiResponse<Paginated<PlatformServiceItem>>>(
    `${BASE_URL}/platform-services/admin/services${qs}`,
    { requiredAuthToken: true, token },
  );
};

export const adminCreateServiceService = async (
  formData: FormData,
): Promise<HttpResult<ApiResponse<PlatformServiceItem>>> => {
  const token = await getAccessToken();
  return httpClient.postForm<ApiResponse<PlatformServiceItem>>(
    `${BASE_URL}/platform-services/admin/services`,
    formData,
    { requiredAuthToken: true, token },
  );
};

export const adminUpdateServiceService = async (
  id: string,
  formData: FormData,
): Promise<HttpResult<ApiResponse<PlatformServiceItem>>> => {
  const token = await getAccessToken();
  return httpClient.patchForm<ApiResponse<PlatformServiceItem>>(
    `${BASE_URL}/platform-services/admin/services/${id}`,
    formData,
    { requiredAuthToken: true, token },
  );
};

export const adminDeleteOrArchiveServiceService = async (
  id: string,
): Promise<
  HttpResult<
    ApiResponse<{ action: "archived" | "deleted"; serviceId: string; message: string }>
  >
> => {
  const token = await getAccessToken();
  return httpClient.delete<
    ApiResponse<{ action: "archived" | "deleted"; serviceId: string; message: string }>
  >(`${BASE_URL}/platform-services/admin/services/${id}`, {
    requiredAuthToken: true,
    token,
  });
};

export const adminListSuperAdminsService = async (): Promise<
  HttpResult<ApiResponse<Array<{ _id: string; fullName: string; email: string }>>>
> => {
  const token = await getAccessToken();
  return httpClient.get<
    ApiResponse<Array<{ _id: string; fullName: string; email: string }>>
  >(`${BASE_URL}/platform-services/admin/admins`, {
    requiredAuthToken: true,
    token,
  });
};

export const adminGetServiceRequestsService = async (
  params: ListParams & {
    status?: string;
    source?: string;
    category?: string;
    assignedAdminId?: string;
    ownerId?: string;
    needsFollowUp?: "true" | "false";
  } = {},
): Promise<
  HttpResult<
    ApiResponse<
      Paginated<AdminServiceRequest> & { summary?: AdminServiceRequestsSummary }
    >
  >
> => {
  const token = await getAccessToken();
  const qs = toQuery(params);
  return httpClient.get<
    ApiResponse<
      Paginated<AdminServiceRequest> & { summary?: AdminServiceRequestsSummary }
    >
  >(`${BASE_URL}/platform-services/admin/requests${qs}`, {
    requiredAuthToken: true,
    token,
  });
};

export const adminGetServiceRequestByIdService = async (
  id: string,
): Promise<HttpResult<ApiResponse<AdminServiceRequest>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<AdminServiceRequest>>(
    `${BASE_URL}/platform-services/admin/requests/${id}`,
    { requiredAuthToken: true, token },
  );
};

export const adminUpdateServiceRequestService = async (
  id: string,
  payload: AdminUpdateServiceRequestPayload,
): Promise<HttpResult<ApiResponse<AdminServiceRequest>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<AdminServiceRequest>>(
    `${BASE_URL}/platform-services/admin/requests/${id}`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const adminAddInternalNoteService = async (
  id: string,
  note: string,
): Promise<HttpResult<ApiResponse<AdminServiceRequest>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<AdminServiceRequest>>(
    `${BASE_URL}/platform-services/admin/requests/${id}/internal-notes`,
    { note },
    { requiredAuthToken: true, token },
  );
};

export const adminLinkPublicLeadService = async (
  id: string,
  payload: { ownerId: string; branchId?: string },
): Promise<HttpResult<ApiResponse<AdminServiceRequest>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<AdminServiceRequest>>(
    `${BASE_URL}/platform-services/admin/requests/${id}/link-owner`,
    payload,
    { requiredAuthToken: true, token },
  );
};
