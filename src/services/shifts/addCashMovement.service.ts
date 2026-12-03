import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { CashMovementPayload, CashTransactionItem } from "../types/shift_interface";

export const ROUTE_URL = "/shifts/:id/cash-movements";

export const addCashMovementService = async (id: string, payload: CashMovementPayload): Promise<HttpResult<ApiResponse<CashTransactionItem>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<CashTransactionItem>>(`${BASE_URL}/shifts/${id}/cash-movements`, payload, { requiredAuthToken: true, token });
};
