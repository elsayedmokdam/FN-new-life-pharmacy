import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { en } from "@/i18n/dictionaries";
import uiReducer from "@/redux/store/slices/uiSlice";
import userReducer from "@/redux/store/slices/userSlice";
import DailyClosingView from "../DailyClosingView";
import type { DailyClosingSummary } from "@/services/types/dailyClosing_interface";

const mockPreview = vi.fn();
const mockList = vi.fn();
const mockCreate = vi.fn();
const mockReopen = vi.fn();
const mockNotifySuccess = vi.fn();
const mockNotifyApiError = vi.fn();

vi.mock("@/services/actions/dailyClosing.action", () => ({
  previewDailyClosingAction: (...args: unknown[]) => mockPreview(...args),
  getDailyClosingsAction: (...args: unknown[]) => mockList(...args),
  createDailyClosingAction: (...args: unknown[]) => mockCreate(...args),
  reopenDailyClosingAction: (...args: unknown[]) => mockReopen(...args),
}));

vi.mock("@/services/actions/transactions.action", () => ({
  verifyTransactionStatusAction: vi.fn(),
}));

vi.mock("@/services/utils/helpers/alerts", () => ({
  notify: {
    success: (...args: unknown[]) => mockNotifySuccess(...args),
    error: vi.fn(),
    info: vi.fn(),
    apiError: (...args: unknown[]) => mockNotifyApiError(...args),
  },
}));

const BRANCH_ID = "507f1f77bcf86cd799439011";

const SAMPLE_PREVIEW: DailyClosingSummary = {
  branchId: BRANCH_ID,
  branchName: "Main Branch",
  closingDate: "2026-12-03",
  businessDate: "2026-12-03",
  alreadyClosed: false,
  existingClosingId: null,
  openingCashMinor: 50000,
  cashSalesMinor: 100000,
  walletSalesMinor: 25000,
  bankTransferSalesMinor: 0,
  visaSalesMinor: 40000,
  mixedSalesCount: 1,
  mixedSalesTotalMinor: 30000,
  cashCollectionsMinor: 15000,
  walletCollectionsMinor: 0,
  bankTransferCollectionsMinor: 0,
  visaCollectionsMinor: 0,
  cashRefundsMinor: 5000,
  walletRefundsMinor: 0,
  bankTransferRefundsMinor: 0,
  visaRefundsMinor: 0,
  netCashMinor: 110000,
  netWalletMinor: 25000,
  netBankTransferMinor: 0,
  netVisaMinor: 40000,
  totalSalesInvoicedMinor: 165000,
  totalReceivedSalesMinor: 165000,
  totalCollectionsMinor: 15000,
  totalRefundsMinor: 5000,
  netDailyRevenueMinor: 175000,
  unpaidTransferredToCustomerMinor: 0,
  customerCreditAppliedMinor: 0,
  cashExpensesMinor: 10000,
  cashDepositsMinor: 0,
  cashWithdrawalsMinor: 0,
  expectedCashMinor: 150000,
  actualCashMinor: 0,
  differenceMinor: -150000,
  discrepancyStatus: "shortage",
};

const renderDailyClosing = (initialPreview: DailyClosingSummary | null = SAMPLE_PREVIEW) => {
  const store = configureStore({
    reducer: { ui: uiReducer, user: userReducer },
    preloadedState: {
      ui: {
        privacy: false,
        unreadNotifications: 0,
        selectedBranchId: BRANCH_ID,
        currency: "EGP",
      },
      user: {
        profile: {
          _id: "507f1f77bcf86cd799439001",
          fullName: "Owner Admin",
          email: "owner@test.com",
          role: "owner" as const,
          status: "active" as const,
        },
        branches: [
          {
            _id: BRANCH_ID,
            name: "Main Branch",
            address: "Cairo",
            phone: "+201000000000",
            status: "active" as const,
          },
        ],
        permissions: null,
        subscription: null,
      },
    },
  });

  return render(
    <Provider store={store}>
      <LocaleProvider locale="en" dict={en}>
        <DailyClosingView
          initialBranchId={BRANCH_ID}
          initialPreview={initialPreview}
          initialHistory={{
            count: 0,
            data: [],
            meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
          }}
          isOwner={true}
        />
      </LocaleProvider>
    </Provider>,
  );
};

describe("DailyClosingView — closingDate Contract, Calculations & Error States", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders SSR preview figures without redundant error toast, fetches new date with closingDate, and clears stale figures on error", async () => {
    mockList.mockResolvedValue({
      ok: true,
      data: {
        data: {
          count: 0,
          data: [],
          meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
        },
      },
    });
    mockPreview.mockResolvedValueOnce({
      ok: false,
      error: { status: 500, message: "Database temporarily unavailable" },
    });

    renderDailyClosing(SAMPLE_PREVIEW);

    // Initial SSR data renders immediately with zero error notifications
    expect(screen.getByText(en["closing.paymentBreakdown"])).toBeInTheDocument();
    expect(mockPreview).not.toHaveBeenCalled();

    // Change closing date -> calls previewDailyClosingAction with closingDate
    const dateInput = document.querySelector('input[type="date"]') as HTMLInputElement;
    fireEvent.change(dateInput, { target: { value: "2026-12-01" } });

    await waitFor(() => {
      expect(mockPreview).toHaveBeenCalledWith(
        expect.objectContaining({
          branchId: BRANCH_ID,
          closingDate: "2026-12-01",
        }),
      );
    });

    // On API error, stale/zero figures are hidden and an explicit error card is shown
    expect(
      await screen.findByTestId("daily-closing-preview-error"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(en["closing.paymentBreakdown"]),
    ).not.toBeInTheDocument();
  });

  it("submits daily closing with closingDate and idempotencyKey cleanly", async () => {
    mockCreate.mockResolvedValue({
      ok: true,
      data: { data: { _id: "cls-1", closingNumber: "CLS-2026-000001" } },
    });
    mockPreview.mockResolvedValue({
      ok: true,
      data: { data: { ...SAMPLE_PREVIEW, alreadyClosed: true, existingClosingId: "cls-1" } },
    });
    mockList.mockResolvedValue({
      ok: true,
      data: {
        data: {
          count: 0,
          data: [],
          meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
        },
      },
    });

    renderDailyClosing(SAMPLE_PREVIEW);

    const cashInput = screen.getByPlaceholderText("0.00");
    fireEvent.change(cashInput, { target: { value: "1500.00" } });
    fireEvent.click(
      screen.getByRole("button", { name: en["closing.submitCloseDay"] }),
    );

    await waitFor(() => {
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          branchId: BRANCH_ID,
          closingDate: "2026-12-03",
          actualCashMinor: 150000,
          idempotencyKey: expect.stringMatching(/^dc-/),
        }),
      );
    });
    expect(mockNotifySuccess).toHaveBeenCalledWith(en["closing.closedSuccess"]);
  });
});
