"use server";

import $SERVICE_REPOSITORY from "../service.repo";

export async function getOnboardingStatusAction() {
  return $SERVICE_REPOSITORY.Onboarding.getStatus();
}

export async function updateOnboardingPreferencesAction(payload: {
  welcomeSeen?: boolean;
  dismiss?: boolean;
  resume?: boolean;
  skipStep?: string;
  unskipStep?: string;
}) {
  return $SERVICE_REPOSITORY.Onboarding.updatePreferences(payload);
}
