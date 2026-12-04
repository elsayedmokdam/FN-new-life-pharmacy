import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type {
  CreateShiftSchedulePayload,
  ShiftAttendanceRecord,
  ShiftSchedule,
  UpdateShiftSchedulePayload,
} from "../types/shift_interface";

export const listShiftSchedulesService = async (
  params: ListParams & {
    branchId?: string;
    employeeId?: string;
    isActive?: boolean;
  } = {},
): Promise<HttpResult<ApiResponse<Paginated<ShiftSchedule>>>> => {
  const token = await getAccessToken();
  const qs = toQuery({
    ...params,
    isActive:
      typeof params.isActive === "boolean" ? String(params.isActive) : undefined,
  });
  return httpClient.get<ApiResponse<Paginated<ShiftSchedule>>>(
    `${BASE_URL}/shifts/schedules${qs}`,
    { requiredAuthToken: true, token },
  );
};

export const createShiftScheduleService = async (
  payload: CreateShiftSchedulePayload,
): Promise<HttpResult<ApiResponse<ShiftSchedule>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<ShiftSchedule>>(
    `${BASE_URL}/shifts/schedules`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const updateShiftScheduleService = async (
  id: string,
  payload: UpdateShiftSchedulePayload,
): Promise<HttpResult<ApiResponse<ShiftSchedule>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<ShiftSchedule>>(
    `${BASE_URL}/shifts/schedules/${id}`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const deactivateShiftScheduleService = async (
  id: string,
): Promise<HttpResult<ApiResponse<{ _id: string; isActive: boolean }>>> => {
  const token = await getAccessToken();
  return httpClient.delete<ApiResponse<{ _id: string; isActive: boolean }>>(
    `${BASE_URL}/shifts/schedules/${id}`,
    { requiredAuthToken: true, token },
  );
};

export const listShiftAttendanceService = async (
  params: ListParams & {
    branchId?: string;
    employeeId?: string;
    status?: string;
    date?: string;
    from?: string;
    to?: string;
  } = {},
): Promise<HttpResult<ApiResponse<Paginated<ShiftAttendanceRecord>>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<Paginated<ShiftAttendanceRecord>>>(
    `${BASE_URL}/shifts/attendance${toQuery(params)}`,
    { requiredAuthToken: true, token },
  );
};

export const excuseShiftAttendanceService = async (
  id: string,
  reason: string,
): Promise<HttpResult<ApiResponse<ShiftAttendanceRecord>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<ShiftAttendanceRecord>>(
    `${BASE_URL}/shifts/attendance/${id}/excuse`,
    { reason },
    { requiredAuthToken: true, token },
  );
};
