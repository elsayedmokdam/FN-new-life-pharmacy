import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams } from "../types/api_interface";
import type {
  RecordSupplierPaymentPayload,
  Supplier,
  SupplierFinancialSummary,
  SupplierLedgerResponse,
  SupplierPayment,
} from "../types/supplier_interface";

export const getSupplierFinancialSummaryService = async (
  supplierId: string,
  params: { branchId?: string; from?: string; to?: string } = {},
): Promise<
  HttpResult<
    ApiResponse<{ supplier: Supplier; summary: SupplierFinancialSummary }>
  >
> => {
  const token = await getAccessToken();
  return httpClient.get(
    `${BASE_URL}/suppliers/${supplierId}/financial-summary${toQuery(params)}`,
    { requiredAuthToken: true, token },
  );
};

export const getSupplierLedgerService = async (
  supplierId: string,
  params: ListParams & {
    branchId?: string;
    type?: string;
    from?: string;
    to?: string;
  } = {},
): Promise<HttpResult<ApiResponse<SupplierLedgerResponse>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<SupplierLedgerResponse>>(
    `${BASE_URL}/suppliers/${supplierId}/ledger${toQuery(params)}`,
    { requiredAuthToken: true, token },
  );
};

export const recordSupplierPaymentService = async (
  supplierId: string,
  payload: RecordSupplierPaymentPayload | FormData,
): Promise<HttpResult<ApiResponse<SupplierPayment>>> => {
  const token = await getAccessToken();
  if (payload instanceof FormData) {
    return httpClient.postForm<ApiResponse<SupplierPayment>>(
      `${BASE_URL}/suppliers/${supplierId}/payments`,
      payload,
      { requiredAuthToken: true, token },
    );
  }
  return httpClient.post<ApiResponse<SupplierPayment>>(
    `${BASE_URL}/suppliers/${supplierId}/payments`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const reverseSupplierPaymentService = async (
  supplierId: string,
  paymentId: string,
  reason: string,
): Promise<HttpResult<ApiResponse<SupplierPayment>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<SupplierPayment>>(
    `${BASE_URL}/suppliers/${supplierId}/payments/${paymentId}/reverse`,
    { reason },
    { requiredAuthToken: true, token },
  );
};
