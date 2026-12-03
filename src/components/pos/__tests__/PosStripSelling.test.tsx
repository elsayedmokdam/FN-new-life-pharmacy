import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { en } from "@/i18n/dictionaries";
import uiReducer from "@/redux/store/slices/uiSlice";
import userReducer from "@/redux/store/slices/userSlice";
import PosView from "../PosView";

const mockPosScan = vi.fn();
const mockCreateSale = vi.fn();

vi.mock("@/services/actions/sales.action", () => ({
  posScanBarcodeAction: (...args: unknown[]) => mockPosScan(...args),
  createSaleAction: (...args: unknown[]) => mockCreateSale(...args),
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
const STRIP_MED_ID = "507f1f77bcf86cd7994390e1";
const CREAM_MED_ID = "507f1f77bcf86cd7994390e2";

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
      },
    },
  });

  render(
    <Provider store={store}>
      <LocaleProvider locale="en" dict={en}>
        <PosView
          initialBranchId={BRANCH_ID}
          initialShift={{
            _id: "507f1f77bcf86cd799439099",
            branchId: BRANCH_ID,
            branch: { _id: BRANCH_ID, name: "Main Branch" },
            employee: { _id: "507f1f77bcf86cd799439001", fullName: "Owner Admin" },
            openedAt: "2026-12-03T08:00:00Z",
            openingCashMinor: 50000,
            cashSalesTotalMinor: 0,
            cashRefundsTotalMinor: 0,
            cashExpensesTotalMinor: 0,
            cashDepositsTotalMinor: 0,
            cashWithdrawalsTotalMinor: 0,
            salesCount: 0,
            status: "open",
          }}
        />
      </LocaleProvider>
    </Provider>,
  );
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("POS Strip-Based vs Non-Strip Selling", () => {
  it("allows selling 1 strip from a 3-strip pack (30 -> 29 strips = 9 packs + 2 strips) and sends saleUnit='strip'", async () => {
    mockPosScan.mockResolvedValueOnce({
      ok: true,
      data: {
        data: {
          exists: true,
          posReady: true,
          reason: "ok",
          parsed: {
            raw: "6221048009991",
            normalized: "6221048009991",
            barcode: "6221048009991",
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
            _id: STRIP_MED_ID,
            scope: "tenant",
            brandName: "Medicine A 30 tabs",
            unitOfMeasurement: "box",
            isStripBased: true,
            stripsPerPack: 3,
            packagingType: "strip_pack",
            defaultSellingPriceMinor: 9000,
            status: "active",
          },
          barcodeRecord: null,
          isStripBased: true,
          stripsPerPack: 3,
          defaultSaleUnit: "pack",
          packageUnit: "box",
          conversionFactor: 3,
          requestedPackages: 1,
          requestedBaseUnits: 3,
          unitSellingPriceMinor: 3000,
          packSellingPriceMinor: 9000,
          stripSellingPriceMinor: 3000,
          packageSellingPriceMinor: 9000,
          availableQuantity: 30,
          availableCompletePacks: 10,
          availableLooseStrips: 0,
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
          _id: "507f1f77bcf86cd7994390f1",
          invoiceNumber: "INV-000101",
          soldAt: "2026-12-03T10:00:00Z",
          subtotalMinor: 3000,
          discountMinor: 0,
          totalMinor: 3000,
          cashReceivedMinor: 3000,
          changeReturnedMinor: 0,
          paymentMethod: "cash",
          status: "completed",
          items: [],
        },
      },
    });

    renderPos();

    const scanInput = screen.getByPlaceholderText(en["pos.scanPlaceholder"]);
    fireEvent.change(scanInput, { target: { value: "6221048009991" } });
    fireEvent.keyDown(scanInput, { key: "Enter" });

    // Cart shows Medicine A with Pack (×3) and Strip toggle + 10 packs + 0 strips (30 strips)
    await waitFor(() => {
      expect(screen.getByText("Medicine A 30 tabs")).toBeInTheDocument();
      expect(screen.getByText(/Stock: 10 packs \+ 0 strips \(30 strips\)/i)).toBeInTheDocument();
    });

    // Switch to selling 1 single strip
    fireEvent.click(screen.getByRole("button", { name: /^Strip$/i }));

    await waitFor(() => {
      expect(screen.getByText(/After sale: 9 packs \+ 2 strips/i)).toBeInTheDocument();
    });

    // Click Exact Due & Complete Sale
    fireEvent.click(screen.getByRole("button", { name: /exact due/i }));
    fireEvent.click(screen.getByRole("button", { name: /complete.*sale/i }));

    await waitFor(() => {
      expect(mockCreateSale).toHaveBeenCalledWith(
        expect.objectContaining({
          branchId: BRANCH_ID,
          items: [
            expect.objectContaining({
              medicineId: STRIP_MED_ID,
              quantity: 1,
              saleUnit: "strip",
              saleQuantity: 1,
            }),
          ],
        }),
      );
    });
  });

  it("does NOT show strip controls for a non-strip cream", async () => {
    mockPosScan.mockResolvedValueOnce({
      ok: true,
      data: {
        data: {
          exists: true,
          posReady: true,
          reason: "ok",
          parsed: {
            raw: "6221048009992",
            normalized: "6221048009992",
            barcode: "6221048009992",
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
            _id: CREAM_MED_ID,
            scope: "tenant",
            brandName: "Fucidin Cream 30g",
            unitOfMeasurement: "tube",
            isStripBased: false,
            stripsPerPack: 1,
            packagingType: "cream",
            defaultSellingPriceMinor: 7500,
            status: "active",
          },
          barcodeRecord: null,
          isStripBased: false,
          stripsPerPack: 1,
          defaultSaleUnit: "pack",
          packageUnit: "tube",
          conversionFactor: 1,
          requestedPackages: 1,
          requestedBaseUnits: 1,
          unitSellingPriceMinor: 7500,
          packSellingPriceMinor: 7500,
          stripSellingPriceMinor: 7500,
          packageSellingPriceMinor: 7500,
          availableQuantity: 12,
          expiredStockQuantity: 0,
          eligibleBatches: [],
          fefoPreview: [],
          warnings: [],
        },
      },
    });

    renderPos();

    const scanInput = screen.getByPlaceholderText(en["pos.scanPlaceholder"]);
    fireEvent.change(scanInput, { target: { value: "6221048009992" } });
    fireEvent.keyDown(scanInput, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getByText("Fucidin Cream 30g")).toBeInTheDocument();
    });
    expect(screen.queryByRole("button", { name: /^Strip$/i })).not.toBeInTheDocument();
  });
});
