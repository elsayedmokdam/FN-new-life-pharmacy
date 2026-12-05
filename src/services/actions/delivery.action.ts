"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import { invalidIdResult, isObjectId } from "../utils/helpers/validators";
import type { ListParams } from "../types/api_interface";
import type {
  CancelDeliveryPayload,
  CreateDeliveryPersonPayload,
  DispatchDeliveryPayload,
  FailOrReturnDeliveryPayload,
  ReconcileDeliveryPayload,
  ReverseDeliveryCollectionPayload,
  UpdateDeliveryPersonPayload,
  UpdateDeliveryStatusPayload,
} from "../types/delivery_interface";

export async function listDeliveryPersonnelAction(
  params: ListParams & {
    type?: string;
    branchId?: string;
    isActive?: boolean;
  } = {},
) {
  return $SERVICE_REPOSITORY.Delivery.listPersonnel(params);
}

export async function listAssignableDeliveryPersonnelAction(
  params: { branchId?: string; search?: string } = {},
) {
  return $SERVICE_REPOSITORY.Delivery.listAssignable(params);
}

export async function createDeliveryPersonAction(
  payload: CreateDeliveryPersonPayload,
) {
  return $SERVICE_REPOSITORY.Delivery.createPerson(payload);
}

export async function updateDeliveryPersonAction(
  id: string,
  payload: UpdateDeliveryPersonPayload,
) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Delivery.updatePerson(id, payload);
}

export async function toggleDeliveryPersonStatusAction(
  id: string,
  isActive: boolean,
) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Delivery.toggleStatus(id, isActive);
}

export async function listPendingDeliveriesAction(
  params: ListParams & {
    branchId?: string;
    deliveryStatus?: string;
    collectionStatus?: string;
    deliveryAssigneeId?: string;
    includeSettled?: boolean;
    from?: string;
    to?: string;
  } = {},
) {
  return $SERVICE_REPOSITORY.Delivery.listPendingDeliveries(params);
}

export async function dispatchDeliveryAction(
  saleId: string,
  payload: DispatchDeliveryPayload = {},
) {
  if (!isObjectId(saleId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Delivery.dispatchDelivery(saleId, payload);
}

export async function updateDeliveryStatusAction(
  saleId: string,
  payload: UpdateDeliveryStatusPayload,
) {
  if (!isObjectId(saleId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Delivery.updateDeliveryStatus(saleId, payload);
}

export async function reconcileDeliveryCollectionAction(
  saleId: string,
  payload: ReconcileDeliveryPayload | FormData,
) {
  if (!isObjectId(saleId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Delivery.reconcileDeliveryCollection(
    saleId,
    payload,
  );
}

export async function reverseDeliveryCollectionAction(
  saleId: string,
  collectionId: string,
  payload: ReverseDeliveryCollectionPayload,
) {
  if (!isObjectId(saleId) || !isObjectId(collectionId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Delivery.reverseDeliveryCollection(
    saleId,
    collectionId,
    payload,
  );
}

export async function failOrReturnDeliveryAction(
  saleId: string,
  payload: FailOrReturnDeliveryPayload,
) {
  if (!isObjectId(saleId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Delivery.failOrReturnDelivery(saleId, payload);
}

export async function cancelDeliveryAction(
  saleId: string,
  payload: CancelDeliveryPayload,
) {
  if (!isObjectId(saleId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Delivery.cancelDelivery(saleId, payload);
}
