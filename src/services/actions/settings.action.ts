"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import type { BusinessSettings, InventorySettings, PlatformSettings, WhatsappSettings } from "../types/settings_interface";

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

export async function getWhatsappSettingsAction() {
  return $SERVICE_REPOSITORY.Whatsapp.getSettings();
}

export async function updateWhatsappSettingsAction(payload: Partial<WhatsappSettings>) {
  return $SERVICE_REPOSITORY.Whatsapp.updateSettings(payload);
}

export async function sendTestWhatsappAction() {
  return $SERVICE_REPOSITORY.Whatsapp.sendTest();
}

export async function sendDeadStockNowAction() {
  return $SERVICE_REPOSITORY.Whatsapp.sendDeadStockNow();
}
