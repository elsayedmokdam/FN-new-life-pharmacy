"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import { invalidIdResult, isObjectId } from "../utils/helpers/validators";
import type { ListParams } from "../types/api_interface";
import type { UserStatus } from "../types/enums";
import type { CreateStaffPayload, ResetStaffPasswordPayload, UpdateStaffPayload } from "../types/staff_interface";

export async function getStaffListAction(params: ListParams & { status?: string; branchId?: string } = {}) {
  return $SERVICE_REPOSITORY.Staff.getStaffList(params);
}

export async function getStaffMemberAction(id: string) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Staff.getStaffMember(id);
}

export async function createStaffAction(payload: CreateStaffPayload) {
  return $SERVICE_REPOSITORY.Staff.createStaff(payload);
}

export async function updateStaffAction(id: string, payload: UpdateStaffPayload) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Staff.updateStaff(id, payload);
}

export async function setStaffStatusAction(id: string, status: UserStatus) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Staff.setStaffStatus(id, status);
}

export async function resetStaffPasswordAction(id: string, payload: ResetStaffPasswordPayload) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Staff.resetStaffPassword(id, payload);
}
