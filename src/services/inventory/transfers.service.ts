import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type { StockRow, StockTransfer } from "../types/inventory_interface";

export const getTransfersService = async (
  params: ListParams & { branchId?: string; status?: string } = {},
): Promise<HttpResult<ApiResponse<Paginated<StockTransfer>>>> => {
  const token = await getAccessToken();
  const qs = toQuery(params);
  return httpClient.get<ApiResponse<Paginated<StockTransfer>>>(
    `${BASE_URL}/inventory/transfers${qs}`,
    { requiredAuthToken: true, token },
  );
};

export const requestTransferService = async (payload: {
  sourceBranchId: string;
  destinationBranchId: string;
  items: Array<{ medicineId: string; quantity: number }>;
  reason?: string;
  idempotencyKey?: string;
}): Promise<HttpResult<ApiResponse<StockTransfer>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<StockTransfer>>(
    `${BASE_URL}/inventory/transfers`,
    payload,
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
