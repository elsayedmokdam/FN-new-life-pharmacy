import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { ParsedBarcodeInfo } from "../types/medicine_interface";

export const ROUTE_URL = "/barcodes/parse";

export const parseBarcodeService = async (
  barcode: string,
): Promise<HttpResult<ApiResponse<ParsedBarcodeInfo>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<ParsedBarcodeInfo>>(
    `${BASE_URL}/barcodes/parse`,
    { barcode },
    { requiredAuthToken: true, token },
  );
};
