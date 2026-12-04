"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import { invalidIdResult, isObjectId } from "../utils/helpers/validators";
import type { ListParams } from "../types/api_interface";
import type {
  CreateSupplierPayload,
  RecordSupplierPaymentPayload,
  UpdateSupplierPayload,
} from "../types/supplier_interface";

export async function getSuppliersAction(params: ListParams & { status?: string } = {}) {
  return $SERVICE_REPOSITORY.Suppliers.getSuppliers(params);
}

export async function createSupplierAction(payload: CreateSupplierPayload) {
  return $SERVICE_REPOSITORY.Suppliers.createSupplier(payload);
}

export async function updateSupplierAction(id: string, payload: UpdateSupplierPayload) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Suppliers.updateSupplier(id, payload);
}

export async function getSupplierLedgerAction(
  supplierId: string,
  params: ListParams & { branchId?: string; type?: string; from?: string; to?: string } = {},
) {
  if (!isObjectId(supplierId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Suppliers.getLedger(supplierId, params);
}

export async function recordSupplierPaymentAction(
  supplierId: string,
  payload: RecordSupplierPaymentPayload | FormData,
) {
  if (!isObjectId(supplierId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Suppliers.recordPayment(supplierId, payload);
}

export async function reverseSupplierPaymentAction(
  supplierId: string,
  paymentId: string,
  reason: string,
) {
  if (!isObjectId(supplierId) || !isObjectId(paymentId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Suppliers.reversePayment(supplierId, paymentId, reason);
}
