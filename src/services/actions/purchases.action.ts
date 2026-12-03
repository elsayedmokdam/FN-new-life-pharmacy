"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import { invalidIdResult, isObjectId } from "../utils/helpers/validators";
import type { ListParams } from "../types/api_interface";
import type { CreatePurchasePayload, UpdatePurchasePayload } from "../types/purchase_interface";

export async function getPurchasesAction(
  params: ListParams & { branchId?: string; supplierId?: string; status?: string; from?: string; to?: string } = {},
) {
  return $SERVICE_REPOSITORY.Purchases.getPurchases(params);
}

export async function getPurchaseAction(id: string) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Purchases.getPurchase(id);
}

export async function createPurchaseAction(payload: CreatePurchasePayload) {
  return $SERVICE_REPOSITORY.Purchases.createPurchase(payload);
}

export async function updatePurchaseAction(id: string, payload: UpdatePurchasePayload) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Purchases.updatePurchase(id, payload);
}

export async function approvePurchaseAction(id: string, payload: { idempotencyKey?: string } = {}) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Purchases.approvePurchase(id, payload);
}

export async function rejectPurchaseAction(id: string, reason: string) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Purchases.rejectPurchase(id, reason);
}

export async function cancelPurchaseAction(id: string, reason: string) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Purchases.cancelPurchase(id, reason);
}

export async function createOcrJobAction(form: FormData) {
  return $SERVICE_REPOSITORY.Purchases.createOcrJob(form);
}

export async function getOcrJobAction(id: string) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Purchases.getOcrJob(id);
}

export async function verifyPurchaseReturnAction(payload: {
  invoiceNumber: string;
  supplierId?: string;
}) {
  return $SERVICE_REPOSITORY.Purchases.verifyPurchaseReturn(payload);
}

export async function getPurchaseReturnsAction(
  params: ListParams & { branchId?: string; supplierId?: string; status?: string } = {},
) {
  return $SERVICE_REPOSITORY.Purchases.getPurchaseReturns(params);
}

export async function createPurchaseReturnAction(payload: {
  purchaseInvoiceId: string;
  items: Array<{ purchaseInvoiceItemId: string; quantity: number }>;
  reason: string;
  idempotencyKey?: string;
}) {
  return $SERVICE_REPOSITORY.Purchases.createPurchaseReturn(payload);
}

export async function approvePurchaseReturnAction(id: string) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Purchases.approvePurchaseReturn(id);
}

export async function rejectPurchaseReturnAction(id: string, reason: string) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Purchases.rejectPurchaseReturn(id, reason);
}

export async function getSupplierCreditsAction(
  params: ListParams & { branchId?: string; supplierId?: string; status?: string } = {},
) {
  return $SERVICE_REPOSITORY.Purchases.getSupplierCredits(params);
}
