import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { Medicine, UpdateBarcodePayload } from "../types/medicine_interface";

export const ROUTE_URL = "/medicines/:id/barcodes/:barcodeId";

export const updateMedicineBarcodeService = async (
  id: string,
  barcodeId: string,
  payload: UpdateBarcodePayload,
): Promise<HttpResult<ApiResponse<Medicine>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<Medicine>>(
    `${BASE_URL}/medicines/${id}/barcodes/${barcodeId}`,
    payload,
    { requiredAuthToken: true, token },
  );
};
