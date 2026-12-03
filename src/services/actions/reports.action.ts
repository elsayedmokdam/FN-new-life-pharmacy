"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import type { ReportKind } from "../types/enums";
import type { ReportFilterParams } from "../types/report_interface";

export async function getReportAction(kind: ReportKind, params: ReportFilterParams = {}) {
  return $SERVICE_REPOSITORY.Reports.getReport(kind, params);
}
