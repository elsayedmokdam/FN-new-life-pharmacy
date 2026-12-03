import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { ScanBarcodeResult } from "../types/medicine_interface";

export const ROUTE_URL = "/medicines/scan-barcode";

export const scanMedicineBarcodeService = async (
  barcode: string,
  branchId?: string,
): Promise<HttpResult<ApiResponse<ScanBarcodeResult>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<ScanBarcodeResult>>(
    `${BASE_URL}/medicines/scan-barcode`,
    branchId ? { barcode, branchId } : { barcode },
    { requiredAuthToken: true, token },
  );
};
