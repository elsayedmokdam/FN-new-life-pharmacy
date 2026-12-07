import { BASE_URL } from "../config";
import { httpClient, type HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type {
  AdminWhatsappOverviewPayload,
  MetaTemplateSummary,
  TenantWhatsappConnectionPayload,
  WhatsappEmbeddedSignupConfig,
  WhatsappIntegrationState,
  WhatsappMessageLogItem,
  WhatsappTemplateConfig,
} from "../types/whatsapp_interface";

export const getTenantWhatsappConnectionService = async (): Promise<
  HttpResult<ApiResponse<TenantWhatsappConnectionPayload>>
> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<TenantWhatsappConnectionPayload>>(
    `${BASE_URL}/whatsapp/connection`,
    { requiredAuthToken: true, token },
  );
};

export const startEmbeddedSignupService = async (): Promise<
  HttpResult<ApiResponse<WhatsappEmbeddedSignupConfig>>
> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<WhatsappEmbeddedSignupConfig>>(
    `${BASE_URL}/whatsapp/embedded-signup/start`,
    {},
    { requiredAuthToken: true, token },
  );
};

export const completeEmbeddedSignupService = async (payload: {
  code: string;
  state: string;
  wabaId?: string;
  phoneNumberId?: string;
  redirectUri?: string;
}): Promise<HttpResult<ApiResponse<WhatsappIntegrationState>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<WhatsappIntegrationState>>(
    `${BASE_URL}/whatsapp/embedded-signup/complete`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const verifyTenantWhatsappConnectionService = async (): Promise<
  HttpResult<ApiResponse<WhatsappIntegrationState>>
> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<WhatsappIntegrationState>>(
    `${BASE_URL}/whatsapp/connection/verify`,
    {},
    { requiredAuthToken: true, token },
  );
};

export const disconnectTenantWhatsappService = async (): Promise<
  HttpResult<ApiResponse<WhatsappIntegrationState>>
> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<WhatsappIntegrationState>>(
    `${BASE_URL}/whatsapp/connection/disconnect`,
    {},
    { requiredAuthToken: true, token },
  );
};

export const updateTenantWhatsappTemplatesService = async (
  templates: WhatsappTemplateConfig[],
): Promise<HttpResult<ApiResponse<WhatsappIntegrationState>>> => {
  const token = await getAccessToken();
  return httpClient.put<ApiResponse<WhatsappIntegrationState>>(
    `${BASE_URL}/whatsapp/templates`,
    { templates },
    { requiredAuthToken: true, token },
  );
};

export const fetchMetaWhatsappTemplatesService = async (): Promise<
  HttpResult<ApiResponse<MetaTemplateSummary[]>>
> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<MetaTemplateSummary[]>>(
    `${BASE_URL}/whatsapp/templates/meta`,
    { requiredAuthToken: true, token },
  );
};

export const listTenantWhatsappMessagesService = async (
  params: ListParams & {
    status?: string;
    direction?: string;
    eventType?: string;
  } = {},
): Promise<HttpResult<ApiResponse<Paginated<WhatsappMessageLogItem>>>> => {
  const token = await getAccessToken();
  const qs = toQuery(params);
  return httpClient.get<ApiResponse<Paginated<WhatsappMessageLogItem>>>(
    `${BASE_URL}/whatsapp/messages${qs}`,
    { requiredAuthToken: true, token },
  );
};

export const sendTenantWhatsappTestService = async (payload: {
  recipientPhone?: string;
  templateName?: string;
  languageCode?: string;
} = {}): Promise<HttpResult<ApiResponse<Record<string, unknown>>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<Record<string, unknown>>>(
    `${BASE_URL}/whatsapp/test`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const getAdminWhatsappOverviewService = async (
  params: ListParams & { status?: string } = {},
): Promise<HttpResult<ApiResponse<AdminWhatsappOverviewPayload>>> => {
  const token = await getAccessToken();
  const qs = toQuery(params);
  return httpClient.get<ApiResponse<AdminWhatsappOverviewPayload>>(
    `${BASE_URL}/whatsapp/admin/overview${qs}`,
    { requiredAuthToken: true, token },
  );
};
