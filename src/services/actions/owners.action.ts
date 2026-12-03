"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import { invalidIdResult, isObjectId } from "../utils/helpers/validators";
import type { ListParams } from "../types/api_interface";
import type { UserStatus } from "../types/enums";
import type { CreateOwnerPayload, UpdateOwnerPayload } from "../types/owner_interface";

export async function getOwnersAction(params: ListParams & { status?: string } = {}) {
  return $SERVICE_REPOSITORY.Owners.getOwners(params);
}

export async function getOwnerAction(id: string) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Owners.getOwner(id);
}

export async function createOwnerAction(payload: CreateOwnerPayload) {
  return $SERVICE_REPOSITORY.Owners.createOwner(payload);
}

export async function updateOwnerAction(id: string, payload: UpdateOwnerPayload) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Owners.updateOwner(id, payload);
}

export async function setOwnerStatusAction(id: string, status: UserStatus) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Owners.setOwnerStatus(id, status);
}
