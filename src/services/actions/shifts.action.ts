"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import { invalidIdResult, isObjectId } from "../utils/helpers/validators";
import type { ListParams } from "../types/api_interface";
import type { CashMovementPayload, HandoverShiftPayload, OpenShiftPayload } from "../types/shift_interface";

export async function getCurrentShiftAction(params: { branchId?: string } = {}) {
  return $SERVICE_REPOSITORY.Shifts.getCurrentShift(params);
}

export async function openShiftAction(payload: OpenShiftPayload) {
  return $SERVICE_REPOSITORY.Shifts.openShift(payload);
}

export async function getShiftsAction(
  params: ListParams & { branchId?: string; employeeId?: string; status?: string; from?: string; to?: string } = {},
) {
  return $SERVICE_REPOSITORY.Shifts.getShifts(params);
}

export async function getShiftAction(id: string) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Shifts.getShift(id);
}

export async function getHandoversAction(
  params: ListParams & { branchId?: string; employeeId?: string; discrepancyStatus?: string; from?: string; to?: string } = {},
) {
  return $SERVICE_REPOSITORY.Shifts.getHandovers(params);
}

export async function addCashMovementAction(id: string, payload: CashMovementPayload) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Shifts.addCashMovement(id, payload);
}

export async function handoverShiftAction(id: string, payload: HandoverShiftPayload) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Shifts.handoverShift(id, payload);
}
