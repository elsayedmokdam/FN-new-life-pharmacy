"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import { invalidIdResult, isObjectId } from "../utils/helpers/validators";
import type { ListParams } from "../types/api_interface";
import type {
  CreateAdjustmentPayload,
  RecordPayrollPaymentPayload,
  UpsertSalaryPayload,
} from "../types/payroll_interface";

export async function listEmployeePayrollOverviewAction() {
  return $SERVICE_REPOSITORY.Payroll.listOverview();
}

export async function upsertEmployeeSalaryAction(
  employeeId: string,
  payload: UpsertSalaryPayload,
) {
  if (!isObjectId(employeeId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Payroll.upsertSalary(employeeId, payload);
}

export async function getEmployeeStatementAction(
  employeeId: string,
  params: { from?: string; to?: string } = {},
) {
  if (!isObjectId(employeeId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Payroll.getStatement(employeeId, params);
}

export async function recordPayrollPaymentAction(
  employeeId: string,
  payload: RecordPayrollPaymentPayload,
) {
  if (!isObjectId(employeeId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Payroll.recordPayment(employeeId, payload);
}

export async function listEmployeeAdjustmentsAction(
  params: ListParams & {
    employeeId?: string;
    type?: string;
    status?: string;
    from?: string;
    to?: string;
  } = {},
) {
  return $SERVICE_REPOSITORY.Payroll.listAdjustments(params);
}

export async function createEmployeeAdjustmentAction(
  payload: CreateAdjustmentPayload,
) {
  return $SERVICE_REPOSITORY.Payroll.createAdjustment(payload);
}

export async function approveEmployeeAdjustmentAction(
  id: string,
  payload: {
    decisionReason?: string;
    branchId?: string;
    collectCashNow?: boolean;
  } = {},
) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Payroll.approveAdjustment(id, payload);
}

export async function rejectEmployeeAdjustmentAction(
  id: string,
  reason: string,
) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Payroll.rejectAdjustment(id, reason);
}

export async function reverseEmployeeAdjustmentAction(
  id: string,
  reason: string,
) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Payroll.reverseAdjustment(id, reason);
}
