import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { SaleInvoice } from "../types/sale_interface";

export interface VerifiedSalesReturn {
  verified: boolean;
  invoice: SaleInvoice;
  returnableItems: Array<{
    salesInvoiceItemId: string;
    medicineId: string;
    medicineName: string;
    quantity: number;
    returnedQuantity: number;
    remainingReturnable: number;
    unitSellingPriceMinor: number;
    lineTotalMinor: number;
  }>;
}

export interface ReturnInspectionRow {
  _id: string;
  branchId?: { _id: string; name: string };
  medicineId?: { _id: string; brandName: string; brandNameAr?: string };
  salesReturnId?: { _id: string; returnNumber: string; returnedAt: string };
  quantity: number;
  status: "pending" | "restocked_sellable" | "damaged" | "expired" | "opened";
  inspectionNotes?: string;
  createdAt?: string;
}

export const verifySalesReturnService = async (payload: {
  invoiceNumber: string;
  customerPhone?: string;
}): Promise<HttpResult<ApiResponse<VerifiedSalesReturn>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<VerifiedSalesReturn>>(
    `${BASE_URL}/sales/returns/verify`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const getReturnInspectionsService = async (
  params: { branchId?: string; status?: string } = {},
): Promise<HttpResult<ApiResponse<ReturnInspectionRow[]>>> => {
  const token = await getAccessToken();
  const q = new URLSearchParams();
  if (params.branchId) q.set("branchId", params.branchId);
  if (params.status) q.set("status", params.status);
  const qs = q.toString() ? `?${q.toString()}` : "";
  return httpClient.get<ApiResponse<ReturnInspectionRow[]>>(
    `${BASE_URL}/sales/returns/inspections${qs}`,
    { requiredAuthToken: true, token },
  );
};

export const resolveReturnInspectionService = async (
  id: string,
  payload: {
    outcome: "restocked_sellable" | "damaged" | "expired" | "opened";
    notes?: string;
  },
): Promise<HttpResult<ApiResponse<ReturnInspectionRow>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<ReturnInspectionRow>>(
    `${BASE_URL}/sales/returns/inspections/${id}/resolve`,
    payload,
    { requiredAuthToken: true, token },
  );
};
