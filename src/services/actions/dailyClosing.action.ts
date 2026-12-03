"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import { invalidIdResult, isObjectId } from "../utils/helpers/validators";
import type { ListParams } from "../types/api_interface";
import type { CreateDailyClosingPayload } from "../types/dailyClosing_interface";

export async function previewDailyClosingAction(params: {
  branchId: string;
  closingDate?: string;
  openingCashMinor?: number;
  actualCashMinor?: number;
}) {
  if (!isObjectId(params.branchId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.DailyClosing.preview(params);
}

export async function getDailyClosingsAction(
  params: ListParams & {
    branchId?: string;
    status?: string;
    from?: string;
    to?: string;
  } = {},
) {
  return $SERVICE_REPOSITORY.DailyClosing.list(params);
}

export async function createDailyClosingAction(
  payload: CreateDailyClosingPayload,
) {
  if (!isObjectId(payload.branchId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.DailyClosing.create(payload);
}

export async function getDailyClosingAction(id: string) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.DailyClosing.get(id);
}

export async function reopenDailyClosingAction(id: string, reason: string) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.DailyClosing.reopen(id, reason);
}
