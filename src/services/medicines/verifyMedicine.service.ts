import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type {
  Medicine,
  MedicineDataSource,
  MedicineRegistrationStatus,
  MedicineVerificationStatus,
} from "../types/medicine_interface";

export const ROUTE_URL = "/medicines/:id/verify";

export const verifyMedicineService = async (
  id: string,
  payload: {
    verificationStatus?: MedicineVerificationStatus;
    registrationNumber?: string;
    registrationStatus?: MedicineRegistrationStatus;
    dataSource?: MedicineDataSource;
  },
): Promise<HttpResult<ApiResponse<Medicine>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<Medicine>>(
    `${BASE_URL}/medicines/${id}/verify`,
    payload,
    { requiredAuthToken: true, token },
  );
};
