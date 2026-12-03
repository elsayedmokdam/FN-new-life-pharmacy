import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { AddBarcodePayload, Medicine } from "../types/medicine_interface";

export const ROUTE_URL = "/medicines/:id/barcodes";

export const addMedicineBarcodeService = async (
  id: string,
  input: string | AddBarcodePayload,
): Promise<HttpResult<ApiResponse<Medicine>>> => {
  const token = await getAccessToken();
  const payload: AddBarcodePayload =
    typeof input === "string" ? { barcode: input } : input;
  return httpClient.post<ApiResponse<Medicine>>(
    `${BASE_URL}/medicines/${id}/barcodes`,
    payload,
    { requiredAuthToken: true, token },
  );
};
