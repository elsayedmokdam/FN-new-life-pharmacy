"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import type {
  CreateUpgradeRequestPayload,
  UpdateUpgradeRequestPayload,
} from "../types/upgradeRequest_interface";

export async function createUpgradeRequestAction(
  payload: CreateUpgradeRequestPayload,
) {
  return $SERVICE_REPOSITORY.UpgradeRequests.create(payload);
}

export async function listMyUpgradeRequestsAction(
  params: Record<string, unknown> = {},
) {
  return $SERVICE_REPOSITORY.UpgradeRequests.listMy(params);
}

export async function cancelMyUpgradeRequestAction(id: string, reason?: string) {
  return $SERVICE_REPOSITORY.UpgradeRequests.cancelMy(id, reason);
}

export async function listAdminUpgradeRequestsAction(
  params: Record<string, unknown> = {},
) {
  return $SERVICE_REPOSITORY.UpgradeRequests.listAdmin(params);
}

export async function updateAdminUpgradeRequestAction(
  id: string,
  payload: UpdateUpgradeRequestPayload,
) {
  return $SERVICE_REPOSITORY.UpgradeRequests.updateAdmin(id, payload);
}

export async function fulfillAdminUpgradeRequestAction(
  id: string,
  formData: FormData,
) {
  return $SERVICE_REPOSITORY.UpgradeRequests.fulfillAdmin(id, formData);
}
