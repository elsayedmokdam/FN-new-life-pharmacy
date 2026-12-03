import type { Period, ReportKind } from "./enums";

export interface ReportFilterParams {
  period?: Period;
  from?: string;
  to?: string;
  branchId?: string;
  supplierId?: string;
  employeeId?: string;
  categoryId?: string;
  lang?: "ar" | "en";
}

export interface ReportPayload {
  kind: ReportKind;
  businessName: string;
  currency: string;
  timezone: string;
  period: { period: string; from?: string; to?: string };
  generatedAt: string;
  summary: Record<string, number | undefined>;
  rows: Array<Record<string, any>>;
  totalRows: number;
}
