import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type {
  ForecastAlertLevel,
  ForecastDataQuality,
  ForecastSummaryPayload,
  MedicineForecastDetailPayload,
  MedicineForecastOverrides,
  StockForecastRow,
} from "../types/inventory_interface";

export interface ForecastListParams extends ListParams {
  branchId?: string;
  alertLevel?: ForecastAlertLevel;
  dataQuality?: ForecastDataQuality;
  needsReorder?: "true" | "false";
  alertsOnly?: "true" | "false";
  sortBy?: "urgency" | "daysRemaining" | "avgDailySales" | "stock" | "reorder";
}

export const getForecastsService = async (
  params: ForecastListParams = {},
): Promise<HttpResult<ApiResponse<Paginated<StockForecastRow>>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<Paginated<StockForecastRow>>>(
    `${BASE_URL}/inventory/forecasts${toQuery(params)}`,
    { requiredAuthToken: true, token },
  );
};

export const getForecastSummaryService = async (
  params: { branchId?: string } = {},
): Promise<HttpResult<ApiResponse<ForecastSummaryPayload>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<ForecastSummaryPayload>>(
    `${BASE_URL}/inventory/forecasts/summary${toQuery(params)}`,
    { requiredAuthToken: true, token },
  );
};

export const getMedicineForecastDetailService = async (
  branchId: string,
  medicineId: string,
): Promise<HttpResult<ApiResponse<MedicineForecastDetailPayload>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<MedicineForecastDetailPayload>>(
    `${BASE_URL}/inventory/forecasts/${branchId}/${medicineId}`,
    { requiredAuthToken: true, token },
  );
};

export const recalculateForecastsService = async (
  payload: { branchId?: string; medicineId?: string } = {},
): Promise<
  HttpResult<ApiResponse<{ updated: number; notified: number; resolved: number }>>
> => {
  const token = await getAccessToken();
  return httpClient.post<
    ApiResponse<{ updated: number; notified: number; resolved: number }>
  >(`${BASE_URL}/inventory/forecasts/recalculate`, payload, {
    requiredAuthToken: true,
    token,
  });
};

export const updateMedicineForecastSettingsService = async (
  medicineId: string,
  payload: MedicineForecastOverrides,
): Promise<
  HttpResult<
    ApiResponse<{ medicineId: string; forecasting: MedicineForecastOverrides }>
  >
> => {
  const token = await getAccessToken();
  return httpClient.patch<
    ApiResponse<{ medicineId: string; forecasting: MedicineForecastOverrides }>
  >(
    `${BASE_URL}/inventory/forecasts/medicine-settings/${medicineId}`,
    payload,
    { requiredAuthToken: true, token },
  );
};
