import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type {
  RemoveStockPayload,
  RemoveStockResponse,
  StockAdjustmentRow,
} from "../types/inventory_interface";

export const removeStockService = async (
  payload: RemoveStockPayload,
): Promise<HttpResult<ApiResponse<RemoveStockResponse>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<RemoveStockResponse>>(
    `${BASE_URL}/inventory/remove-stock`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const getAdjustmentsService = async (
  params: ListParams & {
    branchId?: string;
    medicineId?: string;
    adjustmentType?: string;
    from?: string;
    to?: string;
  } = {},
): Promise<HttpResult<ApiResponse<Paginated<StockAdjustmentRow>>>> => {
  const token = await getAccessToken();
  const qs = toQuery(params);
  return httpClient.get<ApiResponse<Paginated<StockAdjustmentRow>>>(
    `${BASE_URL}/inventory/adjustments${qs}`,
    { requiredAuthToken: true, token },
  );
};
