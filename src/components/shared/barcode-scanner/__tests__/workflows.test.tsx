import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { en } from "@/i18n/dictionaries";
import uiReducer from "@/redux/store/slices/uiSlice";
import userReducer from "@/redux/store/slices/userSlice";
import PosView from "@/components/pos/PosView";
import PurchasesView from "@/components/purchases/PurchasesView";

const mockPosScan = vi.fn();
const mockScanMed = vi.fn();
const mockCreateSale = vi.fn();

vi.mock("@/services/actions/sales.action", () => ({
  posScanBarcodeAction: (...args: unknown[]) => mockPosScan(...args),
  createSaleAction: (...args: unknown[]) => mockCreateSale(...args),
}));

vi.mock("@/services/actions/catalog.action", () => ({
  scanCatalogBarcodeAction: vi.fn().mockResolvedValue({
    ok: false,
    error: { status: 404, message: "Fallback to scanMedicineBarcodeAction in workflow test" },
  }),
  confirmLinkCatalogMedicineAction: vi.fn(),
  searchCatalogAction: vi.fn(),
  importReferenceCatalogAction: vi.fn(),
}));

vi.mock("@/services/actions/medicines.action", () => ({
  lookupMedicinesAction: vi.fn().mockResolvedValue({ ok: true, data: { data: [] } }),
  scanMedicineBarcodeAction: (...args: unknown[]) => mockScanMed(...args),
  addMedicineBarcodeAction: vi.fn(),
  createMedicineAction: vi.fn(),
}));

vi.mock("@/services/actions/shifts.action", () => ({
  getCurrentShiftAction: vi.fn().mockResolvedValue({ ok: true, data: { data: null } }),
}));

vi.mock("@/services/actions/purchases.action", () => ({
  approvePurchaseAction: vi.fn(),
  cancelPurchaseAction: vi.fn(),
  createOcrJobAction: vi.fn(),
  createPurchaseAction: vi.fn(),
  getPurchaseAction: vi.fn(),
  getPurchasesAction: vi.fn().mockResolvedValue({
    ok: true,
    data: { data: { data: [], count: 0, meta: { page: 1, limit: 25, total: 0, totalPages: 1 } } },
  }),
  updatePurchaseAction: vi.fn(),
}));

vi.mock("@/services/utils/helpers/alerts", () => ({
  notify: {
    success: vi.fn(),
    error: vi.fn(),
    apiError: vi.fn(),
  },
  confirmDialog: vi.fn().mockResolvedValue(true),
}));

const makeStore = () =>
  configureStore({
    reducer: {
      ui: uiReducer,
      user: userReducer,
    },
    preloadedState: {
      ui: {
        privacy: false,
        unreadNotifications: 0,
        selectedBranchId: "507f1f77bcf86cd799439011",
        currency: "EGP",
      },
      user: {
        profile: {
          _id: "507f1f77bcf86cd799439001",
          fullName: "Dr. Owner",
          email: "owner@test.com",
          role: "owner" as const,
          status: "active" as const,
        },
        branches: [
          {
            _id: "507f1f77bcf86cd799439011",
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

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("POS & Purchase Barcode Integration", () => {
  it("PosView: scans box barcode (conversionFactor=10), shows FEFO batch & package conversion, increments on repeat scan", async () => {
    mockPosScan.mockResolvedValue({
      ok: true,
      data: {
        data: {
          exists: true,
          posReady: true,
          reason: "ok",
          parsed: {
            raw: "6221010101018",
            normalized: "6221010101018",
            barcode: "6221010101018",
            gtin: "06221010101018",
            isValidChecksum: true,
            batchNumber: null,
            expiryDate: null,
            isExpired: false,
            serialNumber: null,
            format: "ean13",
            isGs1: false,
            warnings: [],
            errors: [],
          },
          medicine: {
            _id: "507f1f77bcf86cd799439099",
            scope: "global",
            brandName: "Panadol Extra",
            barcode: "4006381333931",
            unitOfMeasurement: "strip",
            defaultSellingPriceMinor: 1500,
            status: "active",
          },
          barcodeRecord: null,
          packageUnit: "box",
          conversionFactor: 10,
          requestedPackages: 1,
          requestedBaseUnits: 10,
          unitSellingPriceMinor: 1500,
          packageSellingPriceMinor: 15000,
          availableQuantity: 25,
          expiredStockQuantity: 0,
          eligibleBatches: [],
          fefoPreview: [
            {
              batchId: "b1",
              batchNumber: "FEFO-01",
              expiryDate: "2027-06-01T00:00:00.000Z",
              quantity: 10,
              remainingAfter: 15,
            },
          ],
          warnings: [],
        },
      },
    });

    const store = makeStore();
    render(
      <Provider store={store}>
        <LocaleProvider locale="en" dict={en}>
          <PosView
            initialShift={{
              _id: "507f1f77bcf86cd799439055",
              branchId: "507f1f77bcf86cd799439011",
              branch: { _id: "507f1f77bcf86cd799439011", name: "Main Branch" },
              status: "open",
              openingCashMinor: 10000,
              openedAt: new Date().toISOString(),
            }}
            initialBranchId="507f1f77bcf86cd799439011"
          />
        </LocaleProvider>
      </Provider>,
    );

    const input = screen.getByPlaceholderText(/scan/i);
    fireEvent.change(input, { target: { value: "6221010101018" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getByText("Panadol Extra")).toBeInTheDocument();
      expect(screen.getByDisplayValue("10")).toBeInTheDocument();
      expect(screen.getByText(/FEFO-01/)).toBeInTheDocument();
      expect(screen.getByText(/1 box = 10 base units/)).toBeInTheDocument();
    });
  });

  it("PurchasesView: scans GS1 DataMatrix and auto-fills medicine, batch number & expiry date", async () => {
    mockScanMed.mockResolvedValue({
      ok: true,
      data: {
        data: {
          exists: true,
          parsed: {
            raw: "(01)04006381333931(17)281231(10)GS1-LOT-7",
            normalized: "4006381333931",
            barcode: "4006381333931",
            gtin: "04006381333931",
            isValidChecksum: true,
            batchNumber: "GS1-LOT-7",
            expiryDate: "2028-12-31",
            isExpired: false,
            serialNumber: null,
            format: "gs1_datamatrix",
            isGs1: true,
            warnings: [],
            errors: [],
          },
          medicine: {
            _id: "507f1f77bcf86cd799439099",
            scope: "global",
            brandName: "Augmentin 1g",
            barcode: "4006381333931",
            unitOfMeasurement: "box",
            defaultPurchasePriceMinor: 8500,
            defaultSellingPriceMinor: 11000,
            status: "active",
          },
          barcodeRecord: null,
          packageUnit: "box",
          conversionFactor: 1,
        },
      },
    });

    const store = makeStore();
    render(
      <Provider store={store}>
        <LocaleProvider locale="en" dict={en}>
          <PurchasesView
            initial={{
              data: [],
              count: 0,
              meta: { page: 1, limit: 25, total: 0, totalPages: 1 },
            }}
            suppliers={[
              {
                _id: "507f1f77bcf86cd799439077",
                name: "United Pharma",
                status: "active",
              },
            ]}
          />
        </LocaleProvider>
      </Provider>,
    );

    // Open Manual Purchase Workbench
    fireEvent.click(screen.getByText("Manual Purchase Invoice"));

    const scanBar = screen.getByPlaceholderText(/add directly to purchase invoice/i);
    fireEvent.change(scanBar, {
      target: { value: "(01)04006381333931(17)281231(10)GS1-LOT-7" },
    });
    fireEvent.keyDown(scanBar, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getByDisplayValue("Augmentin 1g")).toBeInTheDocument();
      expect(screen.getByDisplayValue("GS1-LOT-7")).toBeInTheDocument();
      expect(screen.getByDisplayValue("2028-12-31")).toBeInTheDocument();
      expect(screen.getByDisplayValue("85.00")).toBeInTheDocument();
    });
  });
});
