import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { CreateMedicinePayload, Medicine } from "../types/medicine_interface";

export const ROUTE_URL = "/medicines";

export const createMedicineService = async (payload: CreateMedicinePayload): Promise<HttpResult<ApiResponse<Medicine>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<Medicine>>(`${BASE_URL}/medicines`, payload, { requiredAuthToken: true, token });
};
