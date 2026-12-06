import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type {
  CreateTransferPayload,
  ReceiveTransferPayload,
  ResolveTransferDiscrepancyPayload,
  StockRow,
  StockTransfer,
} from "../types/inventory_interface";

export const getTransfersService = async (
  params: ListParams & {
    branchId?: string;
    sourceBranchId?: string;
    destinationBranchId?: string;
    direction?: "all" | "incoming" | "outgoing";
    status?: string;
  } = {},
): Promise<HttpResult<ApiResponse<Paginated<StockTransfer>>>> => {
  const token = await getAccessToken();
  const qs = toQuery(params);
  return httpClient.get<ApiResponse<Paginated<StockTransfer>>>(
    `${BASE_URL}/inventory/transfers${qs}`,
    { requiredAuthToken: true, token },
  );
};

export const getTransferByIdService = async (
  id: string,
): Promise<HttpResult<ApiResponse<StockTransfer>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<StockTransfer>>(
    `${BASE_URL}/inventory/transfers/${id}`,
    { requiredAuthToken: true, token },
  );
};

export const requestTransferService = async (
  payload: CreateTransferPayload,
): Promise<HttpResult<ApiResponse<StockTransfer>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<StockTransfer>>(
    `${BASE_URL}/inventory/transfers`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const submitDraftTransferService = async (
  id: string,
): Promise<HttpResult<ApiResponse<StockTransfer>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<StockTransfer>>(
    `${BASE_URL}/inventory/transfers/${id}/submit`,
    {},
    { requiredAuthToken: true, token },
  );
};

export const approveTransferService = async (
  id: string,
): Promise<HttpResult<ApiResponse<StockTransfer>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<StockTransfer>>(
    `${BASE_URL}/inventory/transfers/${id}/approve`,
    {},
    { requiredAuthToken: true, token },
  );
};

export const dispatchTransferService = async (
  id: string,
  payload: { notes?: string; idempotencyKey?: string } = {},
): Promise<HttpResult<ApiResponse<StockTransfer>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<StockTransfer>>(
    `${BASE_URL}/inventory/transfers/${id}/dispatch`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const receiveTransferService = async (
  id: string,
  payload: ReceiveTransferPayload,
): Promise<HttpResult<ApiResponse<StockTransfer>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<StockTransfer>>(
    `${BASE_URL}/inventory/transfers/${id}/receive`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const resolveTransferDiscrepancyService = async (
  id: string,
  discrepancyId: string,
  payload: ResolveTransferDiscrepancyPayload,
): Promise<HttpResult<ApiResponse<StockTransfer>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<StockTransfer>>(
    `${BASE_URL}/inventory/transfers/${id}/discrepancies/${discrepancyId}/resolve`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const cancelTransferService = async (
  id: string,
  reason: string,
): Promise<HttpResult<ApiResponse<StockTransfer>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<StockTransfer>>(
    `${BASE_URL}/inventory/transfers/${id}/cancel`,
    { reason },
    { requiredAuthToken: true, token },
  );
};

export const completeTransferService = async (
  id: string,
): Promise<HttpResult<ApiResponse<StockTransfer>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<StockTransfer>>(
    `${BASE_URL}/inventory/transfers/${id}/complete`,
    {},
    { requiredAuthToken: true, token },
  );
};

export const rejectTransferService = async (
  id: string,
  reason: string,
): Promise<HttpResult<ApiResponse<StockTransfer>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<StockTransfer>>(
    `${BASE_URL}/inventory/transfers/${id}/reject`,
    { reason },
    { requiredAuthToken: true, token },
  );
};

export const updateStockThresholdService = async (
  id: string,
  payload: { minStockThreshold?: number; suggestedReorderQty?: number },
): Promise<HttpResult<ApiResponse<StockRow>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<StockRow>>(
    `${BASE_URL}/inventory/${id}/threshold`,
    payload,
    { requiredAuthToken: true, token },
  );
};
