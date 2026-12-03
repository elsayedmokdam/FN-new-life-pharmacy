import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type {
  CreateCustomerPayload,
  Customer,
} from "../types/customer_interface";

export const ROUTE_URL = "/customers";

export const createCustomerService = async (
  payload: CreateCustomerPayload,
): Promise<HttpResult<ApiResponse<Customer>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<Customer>>(
    `${BASE_URL}/customers`,
    payload,
    { requiredAuthToken: true, token },
  );
};
