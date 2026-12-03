import { cache } from "react";
import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { BusinessSettings } from "../types/settings_interface";

export const ROUTE_URL = "/settings/business";

/** Per-request deduplicated business settings lookup (strictly single-request scoped). */
export const getBusinessSettingsService = cache(
  async (): Promise<HttpResult<ApiResponse<BusinessSettings>>> => {
    const token = await getAccessToken();
    return httpClient.get<ApiResponse<BusinessSettings>>(
      `${BASE_URL}/settings/business`,
      { requiredAuthToken: true, token },
    );
  },
);
