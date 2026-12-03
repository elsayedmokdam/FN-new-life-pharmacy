import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { ScanBarcodeResult } from "../types/medicine_interface";

export const ROUTE_URL = "/medicines/barcode/:code";

export const lookupByBarcodeService = async (
  code: string,
  branchId?: string,
): Promise<HttpResult<ApiResponse<ScanBarcodeResult>>> => {
  const token = await getAccessToken();
  const qs = branchId ? `?branchId=${encodeURIComponent(branchId)}` : "";
  return httpClient.get<ApiResponse<ScanBarcodeResult>>(
    `${BASE_URL}/medicines/barcode/${encodeURIComponent(code)}${qs}`,
    {
      requiredAuthToken: true,
      token,
    },
  );
};
