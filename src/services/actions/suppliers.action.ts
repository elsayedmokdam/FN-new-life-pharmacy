"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import { invalidIdResult, isObjectId } from "../utils/helpers/validators";
import type { ListParams } from "../types/api_interface";
import type { CreateSupplierPayload, UpdateSupplierPayload } from "../types/supplier_interface";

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
