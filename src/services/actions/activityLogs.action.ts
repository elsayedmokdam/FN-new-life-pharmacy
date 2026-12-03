"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import type { ListParams } from "../types/api_interface";

export async function getActivityLogsAction(
  params: ListParams & { action?: string; entityType?: string; entityId?: string; branchId?: string; userId?: string; from?: string; to?: string } = {},
) {
  return $SERVICE_REPOSITORY.ActivityLogs.getActivityLogs(params);
}
