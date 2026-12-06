import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";

export interface OnboardingStep {
  key: string;
  completed: boolean;
  skipped: boolean;
  href: string;
}

export interface OnboardingStatus {
  steps: OnboardingStep[];
  completedCount: number;
  actualCompletedCount: number;
  totalCount: number;
  percentComplete: number;
  isCompleted: boolean;
  welcomeSeenAt: string | null;
  dismissedAt: string | null;
  completedAt: string | null;
}

export const OnboardingRepo = {
  getStatus: async (): Promise<HttpResult<ApiResponse<OnboardingStatus>>> => {
    const token = await getAccessToken();
    return httpClient.get<ApiResponse<OnboardingStatus>>(
      `${BASE_URL}/onboarding/status`,
      { requiredAuthToken: true, token },
    );
  },

  updatePreferences: async (payload: {
    welcomeSeen?: boolean;
    dismiss?: boolean;
    resume?: boolean;
    skipStep?: string;
    unskipStep?: string;
  }): Promise<HttpResult<ApiResponse<OnboardingStatus>>> => {
    const token = await getAccessToken();
    return httpClient.patch<ApiResponse<OnboardingStatus>>(
      `${BASE_URL}/onboarding/preferences`,
      payload,
      { requiredAuthToken: true, token },
    );
  },
};
