import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { PosImageIdentifyResult } from "../types/sale_interface";

export const ROUTE_URL = "/sales/pos/identify-image";

export const posIdentifyImageService = async (
  formData: FormData,
): Promise<HttpResult<ApiResponse<PosImageIdentifyResult>>> => {
  const token = await getAccessToken();
  return httpClient.postForm<ApiResponse<PosImageIdentifyResult>>(
    `${BASE_URL}/sales/pos/identify-image`,
    formData,
    { requiredAuthToken: true, token, timeout: 60000 },
  );
};
