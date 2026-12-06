"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import { invalidIdResult, isObjectId } from "../utils/helpers/validators";
import type { ListParams } from "../types/api_interface";
import type {
  CreateReturnPayload,
  CreateSalePayload,
} from "../types/sale_interface";

export async function getSalesAction(
  params: ListParams & {
    branchId?: string;
    shiftId?: string;
    cashierId?: string;
    status?: string;
    from?: string;
    to?: string;
  } = {},
) {
  return $SERVICE_REPOSITORY.Sales.getSales(params);
}

export async function getSaleAction(id: string) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Sales.getSale(id);
}

export async function createSaleAction(payload: CreateSalePayload) {
  return $SERVICE_REPOSITORY.Sales.createSale(payload);
}

export async function posScanBarcodeAction(payload: {
  barcode: string;
  branchId: string;
  requestedPackages?: number;
}) {
  if (!isObjectId(payload.branchId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Sales.posScanBarcode(payload);
}

export async function posIdentifyImageAction(formData: FormData) {
  return $SERVICE_REPOSITORY.Sales.posIdentifyImage(formData);
}

export async function posSmartSearchAction(params: {
  branchId: string;
  q: string;
  limit?: number;
  includeSimilar?: boolean;
}) {
  if (!isObjectId(params.branchId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Sales.posSmartSearch(params);
}

export async function getSalesReturnsAction(
  params: ListParams & {
    branchId?: string;
    salesInvoiceId?: string;
    from?: string;
    to?: string;
  } = {},
) {
  return $SERVICE_REPOSITORY.Sales.getSalesReturns(params);
}

export async function createSalesReturnAction(payload: CreateReturnPayload) {
  return $SERVICE_REPOSITORY.Sales.createSalesReturn(payload);
}

export async function verifySalesReturnAction(payload: {
  invoiceNumber: string;
  customerPhone?: string;
}) {
  return $SERVICE_REPOSITORY.Sales.verifySalesReturn(payload);
}

export async function searchReturnableSalesAction(params: {
  medicineId?: string;
  q?: string;
  barcode?: string;
  medicineName?: string;
  invoiceNumber?: string;
  customerId?: string;
  customerPhone?: string;
  branchId?: string;
  from?: string;
  to?: string;
  limit?: number;
}) {
  return $SERVICE_REPOSITORY.Sales.searchReturnableSales(params);
}

export async function getReturnInspectionsAction(
  params: { branchId?: string; status?: string } = {},
) {
  return $SERVICE_REPOSITORY.Sales.getReturnInspections(params);
}

export async function resolveReturnInspectionAction(
  id: string,
  payload: {
    outcome: "restocked_sellable" | "damaged" | "expired" | "opened";
    notes?: string;
  },
) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Sales.resolveReturnInspection(id, payload);
}
