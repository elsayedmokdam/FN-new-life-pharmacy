import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse } from "../types/api_interface";
import type { PartialBarcodeSearchResult } from "../types/medicine_interface";

export const searchBarcodesService = async (params: {
  q: string;
  branchId?: string;
  includeCatalog?: boolean;
  limit?: number;
}): Promise<HttpResult<ApiResponse<PartialBarcodeSearchResult>>> => {
  const token = await getAccessToken();
  const qs = toQuery({
    q: params.q.trim(),
    branchId: params.branchId || undefined,
    includeCatalog: params.includeCatalog ? "true" : undefined,
    limit: params.limit,
  });
  return httpClient.get<ApiResponse<PartialBarcodeSearchResult>>(
    `${BASE_URL}/barcodes/search${qs}`,
    { requiredAuthToken: true, token },
  );
};
