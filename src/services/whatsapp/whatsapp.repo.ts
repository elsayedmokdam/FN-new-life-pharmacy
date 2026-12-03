import { getWhatsappSettingsService } from "./getWhatsappSettings.service";
import { updateWhatsappSettingsService } from "./updateWhatsappSettings.service";
import { sendTestWhatsappService } from "./sendTestWhatsapp.service";
import { sendDeadStockNowService } from "./sendDeadStockNow.service";

export const WhatsappRepo = {
  getSettings: getWhatsappSettingsService,
  updateSettings: updateWhatsappSettingsService,
  sendTest: sendTestWhatsappService,
  sendDeadStockNow: sendDeadStockNowService,
};
