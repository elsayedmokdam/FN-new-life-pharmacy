"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import { invalidIdResult, isObjectId } from "../utils/helpers/validators";
import type { ListParams } from "../types/api_interface";
import type {
  CashMovementPayload,
  CreateShiftSchedulePayload,
  HandoverShiftPayload,
  OpenShiftPayload,
  UpdateShiftSchedulePayload,
} from "../types/shift_interface";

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

export async function listShiftSchedulesAction(
  params: ListParams & { branchId?: string; employeeId?: string; isActive?: boolean } = {},
) {
  return $SERVICE_REPOSITORY.Shifts.listSchedules(params);
}

export async function createShiftScheduleAction(payload: CreateShiftSchedulePayload) {
  return $SERVICE_REPOSITORY.Shifts.createSchedule(payload);
}

export async function updateShiftScheduleAction(
  id: string,
  payload: UpdateShiftSchedulePayload,
) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Shifts.updateSchedule(id, payload);
}

export async function deactivateShiftScheduleAction(id: string) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Shifts.deactivateSchedule(id);
}

export async function listShiftAttendanceAction(
  params: ListParams & {
    branchId?: string;
    employeeId?: string;
    status?: string;
    date?: string;
    from?: string;
    to?: string;
  } = {},
) {
  return $SERVICE_REPOSITORY.Shifts.listAttendance(params);
}

export async function excuseShiftAttendanceAction(id: string, reason: string) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Shifts.excuseAttendance(id, reason);
}
