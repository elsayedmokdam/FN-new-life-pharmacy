"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import { invalidIdResult, isObjectId } from "../utils/helpers/validators";
import type { ListParams } from "../types/api_interface";
import type { CreateBranchPayload, UpdateBranchPayload } from "../types/branch_interface";
import type { BranchStatus, Period } from "../types/enums";

export async function getBranchesAction(params: ListParams & { status?: string } = {}) {
  return $SERVICE_REPOSITORY.Branches.getBranches(params);
}

export async function getBranchAction(id: string) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Branches.getBranch(id);
}

export async function compareBranchesAction(params: { period?: Period; from?: string; to?: string } = {}) {
  return $SERVICE_REPOSITORY.Branches.compareBranches(params);
}

export async function createBranchAction(payload: CreateBranchPayload) {
  return $SERVICE_REPOSITORY.Branches.createBranch(payload);
}

export async function updateBranchAction(id: string, payload: UpdateBranchPayload) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Branches.updateBranch(id, payload);
}

export async function setBranchStatusAction(id: string, status: BranchStatus) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Branches.setBranchStatus(id, status);
}
