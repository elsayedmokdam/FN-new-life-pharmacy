import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { CatalogImportResult } from "../types/medicine_interface";

export const ROUTE_URL = "/medicines/import";

export const importMedicineCatalogService = async (
  formData: FormData,
): Promise<HttpResult<ApiResponse<CatalogImportResult>>> => {
  const token = await getAccessToken();
  return httpClient.postForm<ApiResponse<CatalogImportResult>>(
    `${BASE_URL}/medicines/import`,
    formData,
    { requiredAuthToken: true, token, timeout: 60000 },
  );
};
