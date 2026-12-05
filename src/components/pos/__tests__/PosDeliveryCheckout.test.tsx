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
import { pageStateCache } from "@/lib/pageStateCache";
import PosView from "../PosView";

const mockPosScan = vi.fn();
const mockCreateSale = vi.fn();
const mockListAssignable = vi.fn();

vi.mock("@/services/actions/sales.action", () => ({
  posScanBarcodeAction: (...args: unknown[]) => mockPosScan(...args),
  createSaleAction: (...args: unknown[]) => mockCreateSale(...args),
}));

vi.mock("@/services/actions/delivery.action", () => ({
  listAssignableDeliveryPersonnelAction: (...args: unknown[]) =>
    mockListAssignable(...args),
}));

vi.mock("@/services/actions/medicines.action", () => ({
  lookupMedicinesAction: vi.fn().mockResolvedValue({ ok: true, data: { data: [] } }),
  scanMedicineBarcodeAction: vi.fn(),
  searchBarcodesAction: vi.fn().mockResolvedValue({
    ok: true,
    data: {
      data: {
        query: "",
        normalizedPrefix: "",
        minLength: 3,
        exactCount: 0,
        prefixCount: 0,
        results: [],
      },
    },
  }),
  addMedicineBarcodeAction: vi.fn(),
  createMedicineAction: vi.fn(),
}));

vi.mock("@/services/actions/customers.action", () => ({
  getCustomersAction: vi.fn().mockResolvedValue({
    ok: true,
    data: { data: { data: [], count: 0, meta: { page: 1, limit: 6, total: 0, totalPages: 1 } } },
  }),
  createCustomerAction: vi.fn(),
}));

vi.mock("@/services/actions/shifts.action", () => ({
  getCurrentShiftAction: vi.fn().mockResolvedValue({ ok: true, data: { data: null } }),
}));

vi.mock("@/services/utils/helpers/alerts", () => ({
  notify: {
    success: vi.fn(),
    error: vi.fn(),
    apiError: vi.fn(),
  },
}));

const BRANCH_ID = "507f1f77bcf86cd799439011";
const MED_ID = "507f1f77bcf86cd7994390e1";
const RIDER_ID = "507f1f77bcf86cd7994390f1";

const renderPos = () => {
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
          ownerId: "507f1f77bcf86cd799439001",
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
        subscription: null,
        pharmacyProfile: null,
      },
    },
  });

  return render(
    <Provider store={store}>
      <LocaleProvider locale="en" dict={en}>
        <PosView
          initialShift={{
            _id: "507f1f77bcf86cd799439099",
            branchId: BRANCH_ID,
            employeeId: "507f1f77bcf86cd799439001",
            status: "open",
            openingCashMinor: 10000,
            openedAt: "2026-12-04T08:00:00.000Z",
          }}
          initialBranchId={BRANCH_ID}
        />
      </LocaleProvider>
    </Provider>,
  );
};

afterEach(() => {
  cleanup();
  pageStateCache.clearAll();
  vi.clearAllMocks();
});

describe("POS Delivery Invoice Creation — Deferred Collection & Zero Upfront Payment", () => {
  it("hides immediate cash inputs & insufficient-cash warning in Delivery mode and sends NO upfront payment fields", async () => {
    mockListAssignable.mockResolvedValue({
      ok: true,
      data: {
        data: [
          {
            _id: RIDER_ID,
            ownerId: "507f1f77bcf86cd799439001",
            type: "internal_employee",
            branchIds: [BRANCH_ID],
            fullName: "Ahmed Courier",
            phone: "+201009999999",
            isActive: true,
          },
        ],
      },
    });

    mockPosScan.mockResolvedValueOnce({
      ok: true,
      data: {
        data: {
          exists: true,
          posReady: true,
          reason: "ok",
          parsed: {
            raw: "6223000123456",
            normalized: "6223000123456",
            barcode: "6223000123456",
            format: "ean13",
            isGs1: false,
            gtin: null,
            batchNumber: null,
            expiryDate: null,
            serialNumber: null,
            isValidChecksum: true,
            isExpired: false,
            warnings: [],
            errors: [],
          },
          medicine: {
            _id: MED_ID,
            brandName: "Panadol Extra",
            unitOfMeasurement: "box",
            defaultSellingPriceMinor: 5000,
            isStripBased: false,
          },
          barcodeRecord: null,
          isStripBased: false,
          stripsPerPack: 1,
          defaultSaleUnit: "pack",
          packageUnit: "box",
          conversionFactor: 1,
          requestedPackages: 1,
          requestedBaseUnits: 1,
          unitSellingPriceMinor: 5000,
          packSellingPriceMinor: 5000,
          packageSellingPriceMinor: 5000,
          availableQuantity: 20,
          expiredStockQuantity: 0,
          eligibleBatches: [],
          fefoPreview: [],
          warnings: [],
        },
      },
    });

    mockCreateSale.mockResolvedValueOnce({
      ok: true,
      data: {
        data: {
          _id: "507f1f77bcf86cd7994390aa",
          invoiceNumber: "INV-000555",
          soldAt: "2026-12-04T12:00:00.000Z",
          subtotalMinor: 5000,
          discountMinor: 0,
          deliveryFeeMinor: 1500,
          totalMinor: 6500,
          paidMinor: 0,
          unpaidMinor: 6500,
          cashReceivedMinor: 0,
          changeReturnedMinor: 0,
          paymentMethod: "unpaid",
          paymentStatus: "unpaid",
          status: "pending_delivery",
          invoiceType: "delivery",
          deliveryStatus: "out_for_delivery",
          collectionStatus: "pending_collection",
          items: [],
        },
      },
    });

    renderPos();

    // Scan one medicine into cart
    const scanInput = screen.getByPlaceholderText(en["pos.scanPlaceholder"]);
    fireEvent.change(scanInput, { target: { value: "6223000123456" } });
    fireEvent.keyDown(scanInput, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getByText("Panadol Extra")).toBeInTheDocument();
    });

    // In Immediate mode, "Insufficient cash" IS shown when payment is 0
    expect(screen.getByText(en["pos.insufficientCash"])).toBeInTheDocument();

    // Switch to Delivery mode
    fireEvent.click(screen.getByTestId("pos-mode-delivery-btn"));

    // Immediate cash inputs & "Insufficient cash" MUST disappear; deferred card MUST appear
    expect(screen.queryByText(en["pos.insufficientCash"])).not.toBeInTheDocument();
    expect(screen.queryByText(en["payment.exactDue"])).not.toBeInTheDocument();
    expect(screen.getByTestId("pos-delivery-deferred-card")).toBeInTheDocument();

    // Select assigned courier & add 15.00 EGP delivery fee
    await waitFor(() => {
      expect(screen.getByText(/Ahmed Courier/)).toBeInTheDocument();
    });
    const courierSelect = screen
      .getByRole("option", { name: en["delivery.selectAssignee"] })
      .closest("select") as HTMLSelectElement;
    fireEvent.change(courierSelect, { target: { value: RIDER_ID } });

    const feeInput = screen
      .getByText(en["delivery.fee"])
      .parentElement!.querySelector("input") as HTMLInputElement;
    fireEvent.change(feeInput, { target: { value: "15.00" } });

    // Complete delivery sale
    fireEvent.click(
      screen.getByRole("button", { name: en["pos.completeSale"] }),
    );

    await waitFor(() => {
      expect(mockCreateSale).toHaveBeenCalledTimes(1);
    });

    const sentPayload = mockCreateSale.mock.calls[0][0];
    expect(sentPayload.invoiceType).toBe("delivery");
    expect(sentPayload.deliveryAssigneeId).toBe(RIDER_ID);
    expect(sentPayload.deliveryFeeMinor).toBe(1500);
    // CRITICAL: Must NEVER send upfront payments, credit, or partial flags on Delivery sales!
    expect(sentPayload.payments).toBeUndefined();
    expect(sentPayload.cashReceivedMinor).toBeUndefined();
    expect(sentPayload.applyCustomerCredit).toBeUndefined();
    expect(sentPayload.transferOverpaymentToCredit).toBeUndefined();
    expect(sentPayload.allowPartialPayment).toBeUndefined();
  });
});
