import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse } from "../types/api_interface";
import type { SaleInvoice } from "../types/sale_interface";

export type TransactionStatusType =
  | "sale"
  | "purchase"
  | "sales_return"
  | "purchase_return"
  | "customer_collection"
  | "delivery_collection"
  | "customer_adjustment"
  | "daily_closing"
  | "shift_handover"
  | "stock_transfer";

export interface TransactionStatusResult {
  exists: boolean;
  type: TransactionStatusType;
  idempotencyKey: string;
  entityId: string | null;
  referenceNumber: string | null;
  status: string | null;
  createdAt: string | null;
  sale?: SaleInvoice;
}

export const verifyTransactionStatusService = async (params: {
  type: TransactionStatusType;
  idempotencyKey: string;
}): Promise<HttpResult<ApiResponse<TransactionStatusResult>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<TransactionStatusResult>>(
    `${BASE_URL}/transactions/status${toQuery(params)}`,
    { requiredAuthToken: true, token },
  );
};
