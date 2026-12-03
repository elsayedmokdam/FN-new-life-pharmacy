import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { Medicine, UpdateMedicinePayload } from "../types/medicine_interface";

export const ROUTE_URL = "/medicines/:id";

export const updateMedicineService = async (id: string, payload: UpdateMedicinePayload): Promise<HttpResult<ApiResponse<Medicine>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<Medicine>>(`${BASE_URL}/medicines/${id}`, payload, { requiredAuthToken: true, token });
};
