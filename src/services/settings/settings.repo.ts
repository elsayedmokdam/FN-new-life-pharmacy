import { getBusinessSettingsService } from "./getBusinessSettings.service";
import { updateBusinessSettingsService } from "./updateBusinessSettings.service";
import { getInventorySettingsService } from "./getInventorySettings.service";
import { updateInventorySettingsService } from "./updateInventorySettings.service";
import { getPlatformSettingsService } from "./getPlatformSettings.service";
import { updatePlatformSettingsService } from "./updatePlatformSettings.service";
import {
  deletePharmacyLogoService,
  getPharmacyProfileService,
  updatePharmacyProfileService,
  uploadPharmacyLogoService,
} from "./pharmacyProfile.service";
import {
  getPlatformContactService,
  getPublicSignInContactService,
  updatePlatformContactService,
} from "./platformContact.service";
import {
  getWorkspaceVisibilityService,
  resetWorkspaceVisibilityService,
  updateWorkspaceVisibilityService,
} from "./workspaceVisibility.service";

export const SettingsRepo = {
  getProfile: getPharmacyProfileService,
  updateProfile: updatePharmacyProfileService,
  uploadLogo: uploadPharmacyLogoService,
  deleteLogo: deletePharmacyLogoService,
  getBusiness: getBusinessSettingsService,
  updateBusiness: updateBusinessSettingsService,
  getInventory: getInventorySettingsService,
  updateInventory: updateInventorySettingsService,
  getPlatform: getPlatformSettingsService,
  updatePlatform: updatePlatformSettingsService,
  getPublicSignInContact: getPublicSignInContactService,
  getPlatformContact: getPlatformContactService,
  updatePlatformContact: updatePlatformContactService,
  getWorkspaceVisibility: getWorkspaceVisibilityService,
  updateWorkspaceVisibility: updateWorkspaceVisibilityService,
  resetWorkspaceVisibility: resetWorkspaceVisibilityService,
};
