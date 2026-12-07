"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import type { ListParams } from "../types/api_interface";
import type { WhatsappTemplateConfig } from "../types/whatsapp_interface";

export async function getTenantWhatsappConnectionAction() {
  return $SERVICE_REPOSITORY.Whatsapp.getConnection();
}

export async function startEmbeddedSignupAction() {
  return $SERVICE_REPOSITORY.Whatsapp.startEmbeddedSignup();
}

export async function completeEmbeddedSignupAction(payload: {
  code: string;
  state: string;
  wabaId?: string;
  phoneNumberId?: string;
  redirectUri?: string;
}) {
  return $SERVICE_REPOSITORY.Whatsapp.completeEmbeddedSignup(payload);
}

export async function verifyTenantWhatsappConnectionAction() {
  return $SERVICE_REPOSITORY.Whatsapp.verifyConnection();
}

export async function disconnectTenantWhatsappAction() {
  return $SERVICE_REPOSITORY.Whatsapp.disconnect();
}

export async function updateTenantWhatsappTemplatesAction(
  templates: WhatsappTemplateConfig[],
) {
  return $SERVICE_REPOSITORY.Whatsapp.updateTemplates(templates);
}

export async function fetchMetaWhatsappTemplatesAction() {
  return $SERVICE_REPOSITORY.Whatsapp.fetchMetaTemplates();
}

export async function listTenantWhatsappMessagesAction(
  params: ListParams & {
    status?: string;
    direction?: string;
    eventType?: string;
  } = {},
) {
  return $SERVICE_REPOSITORY.Whatsapp.listMessages(params);
}

export async function sendTenantWhatsappTestAction(
  payload: {
    recipientPhone?: string;
    templateName?: string;
    languageCode?: string;
  } = {},
) {
  return $SERVICE_REPOSITORY.Whatsapp.sendTestCustom(payload);
}

export async function getAdminWhatsappOverviewAction(
  params: ListParams & { status?: string } = {},
) {
  return $SERVICE_REPOSITORY.Whatsapp.adminOverview(params);
}
