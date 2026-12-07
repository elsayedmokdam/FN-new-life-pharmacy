import { getWhatsappSettingsService } from "./getWhatsappSettings.service";
import { updateWhatsappSettingsService } from "./updateWhatsappSettings.service";
import { sendTestWhatsappService } from "./sendTestWhatsapp.service";
import { sendDeadStockNowService } from "./sendDeadStockNow.service";
import {
  completeEmbeddedSignupService,
  disconnectTenantWhatsappService,
  fetchMetaWhatsappTemplatesService,
  getAdminWhatsappOverviewService,
  getTenantWhatsappConnectionService,
  listTenantWhatsappMessagesService,
  sendTenantWhatsappTestService,
  startEmbeddedSignupService,
  updateTenantWhatsappTemplatesService,
  verifyTenantWhatsappConnectionService,
} from "./whatsappIntegration.service";

export const WhatsappRepo = {
  getSettings: getWhatsappSettingsService,
  updateSettings: updateWhatsappSettingsService,
  sendTest: sendTestWhatsappService,
  sendDeadStockNow: sendDeadStockNowService,
  getConnection: getTenantWhatsappConnectionService,
  startEmbeddedSignup: startEmbeddedSignupService,
  completeEmbeddedSignup: completeEmbeddedSignupService,
  verifyConnection: verifyTenantWhatsappConnectionService,
  disconnect: disconnectTenantWhatsappService,
  updateTemplates: updateTenantWhatsappTemplatesService,
  fetchMetaTemplates: fetchMetaWhatsappTemplatesService,
  listMessages: listTenantWhatsappMessagesService,
  sendTestCustom: sendTenantWhatsappTestService,
  adminOverview: getAdminWhatsappOverviewService,
};
