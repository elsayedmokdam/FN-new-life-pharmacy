import type { BranchStatus } from "./enums";

export interface BranchComparisonRow {
  branchId: string;
  branchName: string;
  status?: BranchStatus;
  cashSalesMinor: number;
  cashRefundsMinor?: number;
  netSalesRevenueMinor?: number;
  cogsMinor?: number;
  grossProfitMinor: number;
  totalExpensesMinor?: number;
  inventoryLossesMinor?: number;
  netProfitMinor: number;
  inventoryValueMinor: number;
  handoversCount?: number;
  cashDifferenceMinor?: number;
}

export interface BranchComparisonPayload {
  period: {
    period: string;
    from?: string;
    to?: string;
  };
  branches: BranchComparisonRow[];
}

export interface CreateBranchPayload {
  name: string;
  address: string;
  phone: string;
  receiptHeader?: string;
  receiptFooter?: string;
}

export interface UpdateBranchPayload {
  name?: string;
  address?: string;
  phone?: string;
  receiptHeader?: string;
  receiptFooter?: string;
}
