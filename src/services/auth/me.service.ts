import { cache } from "react";
import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { MePayload } from "../types/auth_interface";

export const ROUTE_URL = "/auth/me";

/**
 * Per-request deduplicated `/auth/me` lookup via `React.cache()`.
 * Eliminates the duplicate `/auth/me` round-trip when both `RootLayout` and a
 * branch-scoped `page.tsx` execute within the same SSR render.
 * Strictly isolated to a single HTTP request (never shared across users/tenants).
 */
export const meService = cache(
  async (): Promise<HttpResult<ApiResponse<MePayload>>> => {
    const token = await getAccessToken();
    return httpClient.get<ApiResponse<MePayload>>(`${BASE_URL}/auth/me`, {
      requiredAuthToken: true,
      token,
    });
  },
);
