import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type {
  WorkspaceVisibility,
  WorkspaceVisibilityPayload,
} from "../types/auth_interface";

export const getWorkspaceVisibilityService = async (): Promise<
  HttpResult<ApiResponse<WorkspaceVisibilityPayload>>
> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<WorkspaceVisibilityPayload>>(
    `${BASE_URL}/settings/workspace-visibility`,
    { requiredAuthToken: true, token },
  );
};

export const updateWorkspaceVisibilityService = async (
  payload: Partial<
    Pick<
      WorkspaceVisibility,
      "hiddenNavSections" | "hiddenDashboardWidgets" | "navOrder"
    >
  >,
): Promise<HttpResult<ApiResponse<WorkspaceVisibilityPayload>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<WorkspaceVisibilityPayload>>(
    `${BASE_URL}/settings/workspace-visibility`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const resetWorkspaceVisibilityService = async (): Promise<
  HttpResult<ApiResponse<WorkspaceVisibilityPayload>>
> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<WorkspaceVisibilityPayload>>(
    `${BASE_URL}/settings/workspace-visibility/reset`,
    {},
    { requiredAuthToken: true, token },
  );
};
