import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { PosScanResult } from "../types/sale_interface";

export const ROUTE_URL = "/sales/pos/scan";

export const posScanBarcodeService = async (payload: {
  barcode: string;
  branchId: string;
  requestedPackages?: number;
}): Promise<HttpResult<ApiResponse<PosScanResult>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<PosScanResult>>(
    `${BASE_URL}/sales/pos/scan`,
    payload,
    { requiredAuthToken: true, token },
  );
};
