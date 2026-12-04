import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type {
  CreateAdjustmentPayload,
  EmployeeAdjustment,
  EmployeeFinancialStatement,
  EmployeePayrollOverviewRow,
  EmployeePayrollPayment,
  EmployeeSalaryProfile,
  RecordPayrollPaymentPayload,
  UpsertSalaryPayload,
} from "../types/payroll_interface";

export const listEmployeePayrollOverviewService = async (): Promise<
  HttpResult<ApiResponse<EmployeePayrollOverviewRow[]>>
> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<EmployeePayrollOverviewRow[]>>(
    `${BASE_URL}/payroll/employees`,
    { requiredAuthToken: true, token },
  );
};

export const upsertEmployeeSalaryService = async (
  employeeId: string,
  payload: UpsertSalaryPayload,
): Promise<HttpResult<ApiResponse<EmployeeSalaryProfile>>> => {
  const token = await getAccessToken();
  return httpClient.put<ApiResponse<EmployeeSalaryProfile>>(
    `${BASE_URL}/payroll/employees/${employeeId}/salary`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const getEmployeeStatementService = async (
  employeeId: string,
  params: { from?: string; to?: string } = {},
): Promise<HttpResult<ApiResponse<EmployeeFinancialStatement>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<EmployeeFinancialStatement>>(
    `${BASE_URL}/payroll/employees/${employeeId}/statement${toQuery(params)}`,
    { requiredAuthToken: true, token },
  );
};

export const recordPayrollPaymentService = async (
  employeeId: string,
  payload: RecordPayrollPaymentPayload,
): Promise<HttpResult<ApiResponse<EmployeePayrollPayment>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<EmployeePayrollPayment>>(
    `${BASE_URL}/payroll/employees/${employeeId}/payments`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const listEmployeeAdjustmentsService = async (
  params: ListParams & {
    employeeId?: string;
    type?: string;
    status?: string;
    from?: string;
    to?: string;
  } = {},
): Promise<HttpResult<ApiResponse<Paginated<EmployeeAdjustment>>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<Paginated<EmployeeAdjustment>>>(
    `${BASE_URL}/payroll/adjustments${toQuery(params)}`,
    { requiredAuthToken: true, token },
  );
};

export const createEmployeeAdjustmentService = async (
  payload: CreateAdjustmentPayload,
): Promise<HttpResult<ApiResponse<EmployeeAdjustment>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<EmployeeAdjustment>>(
    `${BASE_URL}/payroll/adjustments`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const approveEmployeeAdjustmentService = async (
  id: string,
  payload: {
    decisionReason?: string;
    branchId?: string;
    collectCashNow?: boolean;
  } = {},
): Promise<HttpResult<ApiResponse<EmployeeAdjustment>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<EmployeeAdjustment>>(
    `${BASE_URL}/payroll/adjustments/${id}/approve`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const rejectEmployeeAdjustmentService = async (
  id: string,
  reason: string,
): Promise<HttpResult<ApiResponse<EmployeeAdjustment>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<EmployeeAdjustment>>(
    `${BASE_URL}/payroll/adjustments/${id}/reject`,
    { reason },
    { requiredAuthToken: true, token },
  );
};

export const reverseEmployeeAdjustmentService = async (
  id: string,
  reason: string,
): Promise<HttpResult<ApiResponse<EmployeeAdjustment>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<EmployeeAdjustment>>(
    `${BASE_URL}/payroll/adjustments/${id}/reverse`,
    { reason },
    { requiredAuthToken: true, token },
  );
};
