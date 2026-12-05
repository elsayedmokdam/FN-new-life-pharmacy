import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type {
  PharmacyProfile,
  UpdatePharmacyProfilePayload,
} from "../types/settings_interface";

export const getPharmacyProfileService = async (): Promise<
  HttpResult<ApiResponse<PharmacyProfile>>
> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<PharmacyProfile>>(
    `${BASE_URL}/settings/profile`,
    { requiredAuthToken: true, token },
  );
};

export const updatePharmacyProfileService = async (
  payload: UpdatePharmacyProfilePayload,
): Promise<HttpResult<ApiResponse<PharmacyProfile>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<PharmacyProfile>>(
    `${BASE_URL}/settings/profile`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const uploadPharmacyLogoService = async (
  formData: FormData,
): Promise<HttpResult<ApiResponse<PharmacyProfile>>> => {
  const token = await getAccessToken();
  return httpClient.postForm<ApiResponse<PharmacyProfile>>(
    `${BASE_URL}/settings/profile/logo`,
    formData,
    { requiredAuthToken: true, token },
  );
};

export const deletePharmacyLogoService = async (): Promise<
  HttpResult<ApiResponse<PharmacyProfile>>
> => {
  const token = await getAccessToken();
  return httpClient.delete<ApiResponse<PharmacyProfile>>(
    `${BASE_URL}/settings/profile/logo`,
    { requiredAuthToken: true, token },
  );
};
