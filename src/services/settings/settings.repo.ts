import { getBusinessSettingsService } from "./getBusinessSettings.service";
import { updateBusinessSettingsService } from "./updateBusinessSettings.service";
import { getInventorySettingsService } from "./getInventorySettings.service";
import { updateInventorySettingsService } from "./updateInventorySettings.service";
import { getPlatformSettingsService } from "./getPlatformSettings.service";
import { updatePlatformSettingsService } from "./updatePlatformSettings.service";

export const SettingsRepo = {
  getBusiness: getBusinessSettingsService,
  updateBusiness: updateBusinessSettingsService,
  getInventory: getInventorySettingsService,
  updateInventory: updateInventorySettingsService,
  getPlatform: getPlatformSettingsService,
  updatePlatform: updatePlatformSettingsService,
};
