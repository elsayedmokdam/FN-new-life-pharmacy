import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse } from "../types/api_interface";
import type { ReportKind } from "../types/enums";
import type { ReportFilterParams, ReportPayload } from "../types/report_interface";

export const ROUTE_URL = "/reports/:kind";

export const getReportService = async (kind: ReportKind, params: ReportFilterParams = {}): Promise<HttpResult<ApiResponse<ReportPayload>>> => {
  const token = await getAccessToken();
  const slug = kind.replaceAll("_", "-");
  return httpClient.get<ApiResponse<ReportPayload>>(`${BASE_URL}/reports/${slug}${toQuery(params)}`, { requiredAuthToken: true, token });
};
