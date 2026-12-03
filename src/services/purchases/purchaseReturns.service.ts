import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type { PurchaseInvoice } from "../types/purchase_interface";

export interface PurchaseReturnItem {
  _id: string;
  purchaseInvoiceItemId: string;
  medicineId: string;
  medicineNameSnapshot: string;
  batchNumber: string;
  quantity: number;
  unitCostMinor: number;
  lineTotalMinor: number;
}

export interface PurchaseReturn {
  _id: string;
  returnNumber: string;
  status: "pending_approval" | "approved" | "rejected";
  branchId?: { _id: string; name: string };
  supplierId?: { _id: string; name: string };
  purchaseInvoiceId?: { _id: string; invoiceNumber: string };
  items: PurchaseReturnItem[];
  totalAmountMinor: number;
  reason: string;
  createdBy?: { _id: string; fullName: string };
  approvedBy?: { _id: string; fullName: string };
  createdAt?: string;
}

export interface SupplierCredit {
  _id: string;
  creditNumber: string;
  branchId?: { _id: string; name: string };
  supplierId?: { _id: string; name: string };
  purchaseInvoiceId?: { _id: string; invoiceNumber: string };
  purchaseReturnId?: { _id: string; returnNumber: string };
  amountMinor: number;
  status: "open" | "applied" | "settled";
  notes?: string;
  createdAt?: string;
}

export interface VerifiedPurchaseReturn {
  verified: boolean;
  invoice: PurchaseInvoice;
  returnableItems: Array<{
    purchaseInvoiceItemId: string;
    medicineId: string;
    medicineName: string;
    batchId: string | null;
    batchNumber: string;
    expiryDate: string;
    originalQuantity: number;
    returnedQuantity: number;
    batchRemainingQuantity: number;
    maxReturnable: number;
    unitCostMinor: number;
  }>;
}

export const verifyPurchaseReturnService = async (payload: {
  invoiceNumber: string;
  supplierId?: string;
}): Promise<HttpResult<ApiResponse<VerifiedPurchaseReturn>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<VerifiedPurchaseReturn>>(
    `${BASE_URL}/purchases/returns/verify`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const getPurchaseReturnsService = async (
  params: ListParams & { branchId?: string; supplierId?: string; status?: string } = {},
): Promise<HttpResult<ApiResponse<Paginated<PurchaseReturn>>>> => {
  const token = await getAccessToken();
  const qs = toQuery(params);
  return httpClient.get<ApiResponse<Paginated<PurchaseReturn>>>(
    `${BASE_URL}/purchases/returns${qs}`,
    { requiredAuthToken: true, token },
  );
};

export const createPurchaseReturnService = async (payload: {
  purchaseInvoiceId: string;
  items: Array<{ purchaseInvoiceItemId: string; quantity: number }>;
  reason: string;
  idempotencyKey?: string;
}): Promise<HttpResult<ApiResponse<PurchaseReturn>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<PurchaseReturn>>(
    `${BASE_URL}/purchases/returns`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const approvePurchaseReturnService = async (
  id: string,
): Promise<HttpResult<ApiResponse<PurchaseReturn>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<PurchaseReturn>>(
    `${BASE_URL}/purchases/returns/${id}/approve`,
    {},
    { requiredAuthToken: true, token },
  );
};

export const rejectPurchaseReturnService = async (
  id: string,
  reason: string,
): Promise<HttpResult<ApiResponse<PurchaseReturn>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<PurchaseReturn>>(
    `${BASE_URL}/purchases/returns/${id}/reject`,
    { reason },
    { requiredAuthToken: true, token },
  );
};

export const getSupplierCreditsService = async (
  params: ListParams & { branchId?: string; supplierId?: string; status?: string } = {},
): Promise<HttpResult<ApiResponse<Paginated<SupplierCredit>>>> => {
  const token = await getAccessToken();
  const qs = toQuery(params);
  return httpClient.get<ApiResponse<Paginated<SupplierCredit>>>(
    `${BASE_URL}/purchases/supplier-credits${qs}`,
    { requiredAuthToken: true, token },
  );
};
