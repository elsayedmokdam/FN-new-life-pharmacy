import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type { CustomerType } from "../types/enums";
import type { Customer } from "../types/customer_interface";

export const ROUTE_URL = "/customers";

export const getCustomersService = async (
  params: ListParams & {
    phone?: string;
    code?: string;
    balanceFilter?: "debt" | "credit" | "all";
    customerType?: CustomerType;
    status?: string;
  } = {},
): Promise<HttpResult<ApiResponse<Paginated<Customer>>>> => {
  const token = await getAccessToken();
  const qs = toQuery(params);
  return httpClient.get<ApiResponse<Paginated<Customer>>>(
    `${BASE_URL}/customers${qs}`,
    { requiredAuthToken: true, token },
  );
};
