import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse } from "../types/api_interface";
import type { ReturnableSaleMatch } from "../types/sale_interface";

export const searchReturnableSalesService = async (params: {
  barcode?: string;
  medicineName?: string;
  invoiceNumber?: string;
  customerPhone?: string;
  branchId?: string;
  from?: string;
  to?: string;
  limit?: number;
}): Promise<
  HttpResult<ApiResponse<{ matches: ReturnableSaleMatch[]; count: number }>>
> => {
  const token = await getAccessToken();
  const qs = toQuery(params);
  return httpClient.get<
    ApiResponse<{ matches: ReturnableSaleMatch[]; count: number }>
  >(`${BASE_URL}/sales/returns/search${qs}`, {
    requiredAuthToken: true,
    token,
  });
};
