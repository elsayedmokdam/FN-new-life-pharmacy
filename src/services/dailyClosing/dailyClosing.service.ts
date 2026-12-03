import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type {
  CreateDailyClosingPayload,
  DailyClosingRecord,
  DailyClosingSummary,
} from "../types/dailyClosing_interface";

export const previewDailyClosingService = async (params: {
  branchId: string;
  closingDate?: string;
  openingCashMinor?: number;
  actualCashMinor?: number;
}): Promise<HttpResult<ApiResponse<DailyClosingSummary>>> => {
  const token = await getAccessToken();
  const qs = toQuery(params);
  return httpClient.get<ApiResponse<DailyClosingSummary>>(
    `${BASE_URL}/daily-closing/preview${qs}`,
    { requiredAuthToken: true, token },
  );
};

export const getDailyClosingsService = async (
  params: ListParams & {
    branchId?: string;
    status?: string;
    from?: string;
    to?: string;
  } = {},
): Promise<HttpResult<ApiResponse<Paginated<DailyClosingRecord>>>> => {
  const token = await getAccessToken();
  const qs = toQuery(params);
  return httpClient.get<ApiResponse<Paginated<DailyClosingRecord>>>(
    `${BASE_URL}/daily-closing${qs}`,
    { requiredAuthToken: true, token },
  );
};

export const createDailyClosingService = async (
  payload: CreateDailyClosingPayload,
): Promise<HttpResult<ApiResponse<DailyClosingRecord>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<DailyClosingRecord>>(
    `${BASE_URL}/daily-closing`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const getDailyClosingService = async (
  id: string,
): Promise<HttpResult<ApiResponse<DailyClosingRecord>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<DailyClosingRecord>>(
    `${BASE_URL}/daily-closing/${id}`,
    { requiredAuthToken: true, token },
  );
};

export const reopenDailyClosingService = async (
  id: string,
  reason: string,
): Promise<HttpResult<ApiResponse<DailyClosingRecord>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<DailyClosingRecord>>(
    `${BASE_URL}/daily-closing/${id}/reopen`,
    { reason },
    { requiredAuthToken: true, token },
  );
};
