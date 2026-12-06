import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse } from "../types/api_interface";
import type { MedicineProfitabilityPayload } from "../types/dashboard_interface";
import type { MedicineDiscountRank, Period } from "../types/enums";

export const ROUTE_URL = "/dashboard/owner/medicine-profitability";

export interface MedicineProfitabilityParams {
  period?: Period;
  from?: string;
  to?: string;
  branchId?: string;
  rank?: MedicineDiscountRank;
  search?: string;
  sortBy?: "grossProfit" | "profitMargin" | "unitsSold" | "netRevenue";
  minMarginUnits?: number;
  topLimit?: number;
}

export const getMedicineProfitabilityService = async (
  params: MedicineProfitabilityParams = {},
): Promise<HttpResult<ApiResponse<MedicineProfitabilityPayload>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<MedicineProfitabilityPayload>>(
    `${BASE_URL}${ROUTE_URL}${toQuery(params)}`,
    { requiredAuthToken: true, token },
  );
};
