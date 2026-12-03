import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { OcrJob } from "../types/purchase_interface";

export const ROUTE_URL = "/ocr/jobs";

export const createOcrJobService = async (form: FormData): Promise<HttpResult<ApiResponse<OcrJob>>> => {
  const token = await getAccessToken();
  return httpClient.postForm<ApiResponse<OcrJob>>(`${BASE_URL}/ocr/jobs`, form, { requiredAuthToken: true, token, timeout: 60000 });
};
