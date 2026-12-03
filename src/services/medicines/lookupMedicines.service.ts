import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse } from "../types/api_interface";
import type { LookupMedicine } from "../types/medicine_interface";

export const ROUTE_URL = "/medicines/lookup";

export const lookupMedicinesService = async (
  params: {
    barcode?: string;
    q?: string;
    branchId?: string;
    limit?: string | number;
    includeArchived?: boolean | "true" | "false";
  } = {},
): Promise<HttpResult<ApiResponse<LookupMedicine[]>>> => {
  const token = await getAccessToken();
  const normalizedParams = {
    ...params,
    ...(params.includeArchived !== undefined
      ? {
          includeArchived:
            params.includeArchived === true || params.includeArchived === "true"
              ? "true"
              : "false",
        }
      : {}),
  };
  return httpClient.get<ApiResponse<LookupMedicine[]>>(
    `${BASE_URL}/medicines/lookup${toQuery(normalizedParams)}`,
    { requiredAuthToken: true, token },
  );
};
