import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type {
  CatalogImportReport,
  ConfirmLinkCatalogPayload,
  ConfirmLinkCatalogResult,
  ReferenceCatalogEntry,
  UnifiedBarcodeLookupResult,
} from "../types/catalog_interface";

export const searchCatalogService = async (
  params: ListParams & {
    barcode?: string;
    hasBarcode?: string;
    hasDuplicateBarcode?: string;
  } = {},
): Promise<HttpResult<ApiResponse<Paginated<ReferenceCatalogEntry>>>> => {
  const token = await getAccessToken();
  const qs = toQuery(params);
  return httpClient.get<ApiResponse<Paginated<ReferenceCatalogEntry>>>(
    `${BASE_URL}/catalog${qs}`,
    { requiredAuthToken: true, token },
  );
};

export const scanCatalogBarcodeService = async (
  barcode: string,
  branchId?: string,
): Promise<HttpResult<ApiResponse<UnifiedBarcodeLookupResult>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<UnifiedBarcodeLookupResult>>(
    `${BASE_URL}/catalog/scan`,
    branchId ? { barcode, branchId } : { barcode },
    { requiredAuthToken: true, token },
  );
};

export const confirmLinkCatalogMedicineService = async (
  payload: ConfirmLinkCatalogPayload,
): Promise<HttpResult<ApiResponse<ConfirmLinkCatalogResult>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<ConfirmLinkCatalogResult>>(
    `${BASE_URL}/catalog/confirm-link`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const importReferenceCatalogService = async (
  formData: FormData,
): Promise<HttpResult<ApiResponse<CatalogImportReport>>> => {
  const token = await getAccessToken();
  return httpClient.postForm<ApiResponse<CatalogImportReport>>(
    `${BASE_URL}/catalog/import`,
    formData,
    { requiredAuthToken: true, token, timeout: 60000 },
  );
};
