import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type { Medicine } from "../types/medicine_interface";

export const ROUTE_URL = "/medicines";

export const getMedicinesService = async (params: ListParams & { barcode?: string; dosageForm?: string; status?: string } = {}): Promise<HttpResult<ApiResponse<Paginated<Medicine>>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<Paginated<Medicine>>>(`${BASE_URL}/medicines${toQuery(params)}`, { requiredAuthToken: true, token });
};
