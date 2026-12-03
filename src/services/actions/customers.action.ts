"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import { invalidIdResult, isObjectId } from "../utils/helpers/validators";
import type { ListParams } from "../types/api_interface";
import type { CustomerType } from "../types/enums";
import type {
  AdjustCustomerBalancePayload,
  CreateCustomerPayload,
  RecordCustomerCollectionPayload,
  UpdateCustomerPayload,
} from "../types/customer_interface";

export async function getCustomersAction(
  params: ListParams & {
    phone?: string;
    code?: string;
    balanceFilter?: "debt" | "credit" | "all";
    customerType?: CustomerType;
    status?: string;
  } = {},
) {
  return $SERVICE_REPOSITORY.Customers.getCustomers(params);
}

export async function createCustomerAction(payload: CreateCustomerPayload) {
  return $SERVICE_REPOSITORY.Customers.createCustomer(payload);
}

export async function updateCustomerAction(
  id: string,
  payload: UpdateCustomerPayload,
) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Customers.updateCustomer(id, payload);
}

export async function getCustomerSalesAction(
  id: string,
  params: ListParams = {},
) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Customers.getCustomerSales(id, params);
}

export async function getCustomerLedgerAction(
  id: string,
  params: ListParams = {},
) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Customers.getCustomerLedger(id, params);
}

export async function recordCustomerCollectionAction(
  id: string,
  payload: RecordCustomerCollectionPayload,
) {
  if (!isObjectId(id)) return invalidIdResult();
  if (!isObjectId(payload.branchId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Customers.recordCustomerCollection(id, payload);
}

export async function adjustCustomerBalanceAction(
  id: string,
  payload: AdjustCustomerBalancePayload,
) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Customers.adjustCustomerBalance(id, payload);
}
