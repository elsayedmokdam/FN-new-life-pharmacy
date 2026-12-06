import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse } from "../types/api_interface";
import type { PosSmartSearchPayload } from "../types/sale_interface";

export const posSmartSearchService = async (params: {
  branchId: string;
  q: string;
  limit?: number;
  includeSimilar?: boolean;
}): Promise<HttpResult<ApiResponse<PosSmartSearchPayload>>> => {
  const token = await getAccessToken();
  const qs = toQuery({
    branchId: params.branchId,
    q: params.q,
    limit: params.limit,
    includeSimilar: params.includeSimilar ? "true" : "false",
  });
  return httpClient.get<ApiResponse<PosSmartSearchPayload>>(
    `${BASE_URL}/pos/smart-search${qs}`,
    { requiredAuthToken: true, token },
  );
};
