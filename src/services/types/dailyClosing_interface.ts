import type { DailyClosingStatus, DiscrepancyStatus } from "./enums";

export interface DailyClosingSummary {
  branchId?: string;
  branchName?: string;
  closingDate?: string;
  businessDate?: string;
  periodStart?: string;
  periodEnd?: string;
  alreadyClosed?: boolean;
  existingClosingId?: string | null;
  openingCashMinor: number;
  cashSalesMinor: number;
  walletSalesMinor: number;
  bankTransferSalesMinor: number;
  visaSalesMinor: number;
  mixedSalesCount: number;
  mixedSalesTotalMinor: number;
  cashCollectionsMinor: number;
  walletCollectionsMinor: number;
  bankTransferCollectionsMinor: number;
  visaCollectionsMinor: number;
  cashRefundsMinor: number;
  walletRefundsMinor: number;
  bankTransferRefundsMinor: number;
  visaRefundsMinor: number;
  netCashMinor: number;
  netWalletMinor: number;
  netBankTransferMinor: number;
  netVisaMinor: number;
  totalSalesInvoicedMinor: number;
  totalReceivedSalesMinor: number;
  totalCollectionsMinor: number;
  totalRefundsMinor: number;
  netDailyRevenueMinor: number;
  unpaidTransferredToCustomerMinor: number;
  customerCreditAppliedMinor: number;
  cashExpensesMinor: number;
  cashDepositsMinor: number;
  cashWithdrawalsMinor: number;
  expectedCashMinor: number;
  actualCashMinor: number;
  differenceMinor: number;
  discrepancyStatus: DiscrepancyStatus;
}

export interface DailyClosingRecord extends Omit<DailyClosingSummary, "branchId"> {
  _id: string;
  closingNumber: string;
  branchId: { _id: string; name: string } | string;
  status: DailyClosingStatus;
  closedBy?: { _id: string; fullName: string } | string | null;
  closedAt?: string;
  reopenedBy?: { _id: string; fullName: string } | string | null;
  reopenedAt?: string | null;
  reopenReason?: string | null;
  notes?: string;
  createdAt?: string;
}

export interface CreateDailyClosingPayload {
  branchId: string;
  closingDate?: string;
  openingCashMinor?: number;
  actualCashMinor: number;
  notes?: string;
  idempotencyKey?: string;
}
