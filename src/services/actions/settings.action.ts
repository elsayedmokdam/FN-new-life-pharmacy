"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import type {
  BusinessSettings,
  InventorySettings,
  PlatformSettings,
  UpdatePharmacyProfilePayload,
  UpdatePlatformContactPayload,
  WhatsappSettings,
} from "../types/settings_interface";

export async function getPharmacyProfileAction() {
  return $SERVICE_REPOSITORY.Settings.getProfile();
}

export async function updatePharmacyProfileAction(
  payload: UpdatePharmacyProfilePayload,
) {
  return $SERVICE_REPOSITORY.Settings.updateProfile(payload);
}

export async function uploadPharmacyLogoAction(formData: FormData) {
  return $SERVICE_REPOSITORY.Settings.uploadLogo(formData);
}

export async function deletePharmacyLogoAction() {
  return $SERVICE_REPOSITORY.Settings.deleteLogo();
}

export async function getBusinessSettingsAction() {
  return $SERVICE_REPOSITORY.Settings.getBusiness();
}

export async function updateBusinessSettingsAction(payload: Partial<BusinessSettings>) {
  return $SERVICE_REPOSITORY.Settings.updateBusiness(payload);
}

export async function getInventorySettingsAction() {
  return $SERVICE_REPOSITORY.Settings.getInventory();
}

export async function updateInventorySettingsAction(payload: Partial<InventorySettings>) {
  return $SERVICE_REPOSITORY.Settings.updateInventory(payload);
}

export async function getPlatformSettingsAction() {
  return $SERVICE_REPOSITORY.Settings.getPlatform();
}

export async function updatePlatformSettingsAction(payload: Partial<PlatformSettings>) {
  return $SERVICE_REPOSITORY.Settings.updatePlatform(payload);
}

export async function getPublicSignInContactAction() {
  return $SERVICE_REPOSITORY.Settings.getPublicSignInContact();
}

export async function getPlatformContactAction() {
  return $SERVICE_REPOSITORY.Settings.getPlatformContact();
}

export async function updatePlatformContactAction(
  payload: UpdatePlatformContactPayload,
) {
  return $SERVICE_REPOSITORY.Settings.updatePlatformContact(payload);
}

export async function getWhatsappSettingsAction() {
  return $SERVICE_REPOSITORY.Whatsapp.getSettings();
}

export async function updateWhatsappSettingsAction(payload: Partial<WhatsappSettings>) {
  return $SERVICE_REPOSITORY.Whatsapp.updateSettings(payload);
}

export async function sendTestWhatsappAction() {
  return $SERVICE_REPOSITORY.Whatsapp.sendTest();
}

import type { WorkspaceVisibility } from "../types/auth_interface";

export async function getWorkspaceVisibilityAction() {
  return $SERVICE_REPOSITORY.Settings.getWorkspaceVisibility();
}

export async function updateWorkspaceVisibilityAction(
  payload: Partial<
    Pick<
      WorkspaceVisibility,
      "hiddenNavSections" | "hiddenDashboardWidgets" | "navOrder"
    >
  >,
) {
  return $SERVICE_REPOSITORY.Settings.updateWorkspaceVisibility(payload);
}

export async function resetWorkspaceVisibilityAction() {
  return $SERVICE_REPOSITORY.Settings.resetWorkspaceVisibility();
}

export async function sendDeadStockNowAction() {
  return $SERVICE_REPOSITORY.Whatsapp.sendDeadStockNow();
}
