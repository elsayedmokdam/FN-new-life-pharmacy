import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams } from "../types/api_interface";
import type {
  AdjustCustomerBalancePayload,
  Customer,
  CustomerCollectionResult,
  CustomerLedgerEntry,
  CustomerLedgerPayload,
  RecordCustomerCollectionPayload,
} from "../types/customer_interface";

export const getCustomerLedgerService = async (
  id: string,
  params: ListParams = {},
): Promise<HttpResult<ApiResponse<CustomerLedgerPayload>>> => {
  const token = await getAccessToken();
  const qs = toQuery(params);
  return httpClient.get<ApiResponse<CustomerLedgerPayload>>(
    `${BASE_URL}/customers/${id}/ledger${qs}`,
    { requiredAuthToken: true, token },
  );
};

export const recordCustomerCollectionService = async (
  id: string,
  payload: RecordCustomerCollectionPayload,
): Promise<HttpResult<ApiResponse<CustomerCollectionResult>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<CustomerCollectionResult>>(
    `${BASE_URL}/customers/${id}/collections`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const adjustCustomerBalanceService = async (
  id: string,
  payload: AdjustCustomerBalancePayload,
): Promise<
  HttpResult<ApiResponse<{ customer: Customer; ledgerEntry: CustomerLedgerEntry }>>
> => {
  const token = await getAccessToken();
  return httpClient.post<
    ApiResponse<{ customer: Customer; ledgerEntry: CustomerLedgerEntry }>
  >(`${BASE_URL}/customers/${id}/adjustments`, payload, {
    requiredAuthToken: true,
    token,
  });
};
