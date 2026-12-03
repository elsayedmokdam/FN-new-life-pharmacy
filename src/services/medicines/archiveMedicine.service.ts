import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { MedicineStatus } from "../types/enums";
import type { Medicine } from "../types/medicine_interface";

export const ROUTE_URL = "/medicines/:id/archive";

export const archiveMedicineService = async (id: string, status: MedicineStatus): Promise<HttpResult<ApiResponse<Medicine>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<Medicine>>(`${BASE_URL}/medicines/${id}/archive`, { status }, { requiredAuthToken: true, token });
};
