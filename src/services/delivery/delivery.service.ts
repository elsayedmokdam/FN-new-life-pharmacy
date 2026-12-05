import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type {
  CancelDeliveryPayload,
  CreateDeliveryPersonPayload,
  DeliveryCollectionRecord,
  DeliveryPerson,
  DispatchDeliveryPayload,
  FailOrReturnDeliveryPayload,
  PendingDeliveriesResponse,
  ReconcileDeliveryPayload,
  ReverseDeliveryCollectionPayload,
  UpdateDeliveryPersonPayload,
  UpdateDeliveryStatusPayload,
} from "../types/delivery_interface";
import type { SaleInvoice, SaleReturn } from "../types/sale_interface";

export const listDeliveryPersonnelService = async (
  params: ListParams & {
    type?: string;
    branchId?: string;
    isActive?: boolean;
  } = {},
): Promise<HttpResult<ApiResponse<Paginated<DeliveryPerson>>>> => {
  const token = await getAccessToken();
  const qs = toQuery({
    ...params,
    isActive:
      typeof params.isActive === "boolean" ? String(params.isActive) : undefined,
  });
  return httpClient.get<ApiResponse<Paginated<DeliveryPerson>>>(
    `${BASE_URL}/delivery-personnel${qs}`,
    { requiredAuthToken: true, token },
  );
};

export const listAssignableDeliveryPersonnelService = async (
  params: { branchId?: string; search?: string } = {},
): Promise<HttpResult<ApiResponse<DeliveryPerson[]>>> => {
  const token = await getAccessToken();
  const qs = toQuery(params);
  return httpClient.get<ApiResponse<DeliveryPerson[]>>(
    `${BASE_URL}/delivery-personnel/assignable${qs}`,
    { requiredAuthToken: true, token },
  );
};

export const createDeliveryPersonService = async (
  payload: CreateDeliveryPersonPayload,
): Promise<HttpResult<ApiResponse<DeliveryPerson>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<DeliveryPerson>>(
    `${BASE_URL}/delivery-personnel`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const updateDeliveryPersonService = async (
  id: string,
  payload: UpdateDeliveryPersonPayload,
): Promise<HttpResult<ApiResponse<DeliveryPerson>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<DeliveryPerson>>(
    `${BASE_URL}/delivery-personnel/${id}`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const toggleDeliveryPersonStatusService = async (
  id: string,
  isActive: boolean,
): Promise<HttpResult<ApiResponse<DeliveryPerson>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<DeliveryPerson>>(
    `${BASE_URL}/delivery-personnel/${id}/status`,
    { isActive },
    { requiredAuthToken: true, token },
  );
};

export const listPendingDeliveriesService = async (
  params: ListParams & {
    branchId?: string;
    deliveryStatus?: string;
    collectionStatus?: string;
    deliveryAssigneeId?: string;
    includeSettled?: boolean;
    from?: string;
    to?: string;
  } = {},
): Promise<HttpResult<ApiResponse<PendingDeliveriesResponse>>> => {
  const token = await getAccessToken();
  const qs = toQuery({
    ...params,
    includeSettled:
      typeof params.includeSettled === "boolean"
        ? String(params.includeSettled)
        : undefined,
  });
  return httpClient.get<ApiResponse<PendingDeliveriesResponse>>(
    `${BASE_URL}/sales/deliveries/pending${qs}`,
    { requiredAuthToken: true, token },
  );
};

export const dispatchDeliveryService = async (
  saleId: string,
  payload: DispatchDeliveryPayload = {},
): Promise<HttpResult<ApiResponse<SaleInvoice>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<SaleInvoice>>(
    `${BASE_URL}/sales/${saleId}/delivery-dispatch`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const updateDeliveryStatusService = async (
  saleId: string,
  payload: UpdateDeliveryStatusPayload,
): Promise<HttpResult<ApiResponse<SaleInvoice>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<SaleInvoice>>(
    `${BASE_URL}/sales/${saleId}/delivery-status`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const reconcileDeliveryCollectionService = async (
  saleId: string,
  payload: ReconcileDeliveryPayload | FormData,
): Promise<
  HttpResult<
    ApiResponse<{
      duplicate: boolean;
      collection: DeliveryCollectionRecord;
      sale: SaleInvoice;
    }>
  >
> => {
  const token = await getAccessToken();
  if (payload instanceof FormData) {
    return httpClient.postForm(
      `${BASE_URL}/sales/${saleId}/delivery-collect`,
      payload,
      { requiredAuthToken: true, token },
    );
  }
  return httpClient.post(
    `${BASE_URL}/sales/${saleId}/delivery-collect`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const reverseDeliveryCollectionService = async (
  saleId: string,
  collectionId: string,
  payload: ReverseDeliveryCollectionPayload,
): Promise<
  HttpResult<
    ApiResponse<{
      reversal: DeliveryCollectionRecord;
      sale: SaleInvoice;
    }>
  >
> => {
  const token = await getAccessToken();
  return httpClient.post(
    `${BASE_URL}/sales/${saleId}/delivery-collections/${collectionId}/reverse`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const failOrReturnDeliveryService = async (
  saleId: string,
  payload: FailOrReturnDeliveryPayload,
): Promise<
  HttpResult<
    ApiResponse<{
      sale: SaleInvoice;
      salesReturn: SaleReturn;
    }>
  >
> => {
  const token = await getAccessToken();
  return httpClient.post(
    `${BASE_URL}/sales/${saleId}/delivery-fail-return`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const cancelDeliveryService = async (
  saleId: string,
  payload: CancelDeliveryPayload,
): Promise<HttpResult<ApiResponse<SaleInvoice>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<SaleInvoice>>(
    `${BASE_URL}/sales/${saleId}/delivery-cancel`,
    payload,
    { requiredAuthToken: true, token },
  );
};
