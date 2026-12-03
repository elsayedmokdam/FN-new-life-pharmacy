import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams } from "../types/api_interface";
import type { CustomerSalesHistory } from "../types/customer_interface";

export const ROUTE_URL = "/customers/:id/sales";

export const getCustomerSalesService = async (
  id: string,
  params: ListParams = {},
): Promise<HttpResult<ApiResponse<CustomerSalesHistory>>> => {
  const token = await getAccessToken();
  const qs = toQuery(params);
  return httpClient.get<ApiResponse<CustomerSalesHistory>>(
    `${BASE_URL}/customers/${id}/sales${qs}`,
    { requiredAuthToken: true, token },
  );
};
