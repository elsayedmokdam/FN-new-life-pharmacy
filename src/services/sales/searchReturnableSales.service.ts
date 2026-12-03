import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse } from "../types/api_interface";
import type { ReturnableSaleMatch, SaleInvoice } from "../types/sale_interface";

export interface SearchReturnableSalesParams {
  medicineId?: string;
  q?: string;
  barcode?: string;
  medicineName?: string;
  invoiceNumber?: string;
  customerId?: string;
  customerPhone?: string;
  branchId?: string;
  from?: string;
  to?: string;
  limit?: number;
}

export interface SearchReturnableSalesPayload {
  matches: ReturnableSaleMatch[];
  data?: SaleInvoice[];
  count: number;
}

export const searchReturnableSalesService = async (
  params: SearchReturnableSalesParams,
): Promise<HttpResult<ApiResponse<SearchReturnableSalesPayload>>> => {
  const token = await getAccessToken();
  const qs = toQuery(params);
  return httpClient.get<ApiResponse<SearchReturnableSalesPayload>>(
    `${BASE_URL}/sales/returns/search${qs}`,
    {
      requiredAuthToken: true,
      token,
    },
  );
};
