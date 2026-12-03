import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { Medicine } from "../types/medicine_interface";

export const ROUTE_URL = "/medicines/:id";

export const getMedicineService = async (id: string): Promise<HttpResult<ApiResponse<Medicine>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<Medicine>>(`${BASE_URL}/medicines/${id}`, { requiredAuthToken: true, token });
};
