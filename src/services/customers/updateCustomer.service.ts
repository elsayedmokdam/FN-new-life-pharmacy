import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type {
  Customer,
  UpdateCustomerPayload,
} from "../types/customer_interface";

export const ROUTE_URL = "/customers/:id";

export const updateCustomerService = async (
  id: string,
  payload: UpdateCustomerPayload,
): Promise<HttpResult<ApiResponse<Customer>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<Customer>>(
    `${BASE_URL}/customers/${id}`,
    payload,
    { requiredAuthToken: true, token },
  );
};
