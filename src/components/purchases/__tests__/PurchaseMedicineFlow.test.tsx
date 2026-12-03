import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { en } from "@/i18n/dictionaries";
import uiReducer from "@/redux/store/slices/uiSlice";
import userReducer from "@/redux/store/slices/userSlice";
import PurchasesView from "../PurchasesView";

const mockLookup = vi.fn();
const mockScanMed = vi.fn();
const mockCreateMed = vi.fn();
const mockCreatePurchase = vi.fn();
const mockNotifyError = vi.fn();
const mockNotifySuccess = vi.fn();

vi.mock("@/services/actions/catalog.action", () => ({
  scanCatalogBarcodeAction: vi.fn().mockResolvedValue({
    ok: false,
    error: { status: 404, message: "Fallback to scanMedicineBarcodeAction in legacy test" },
  }),
  confirmLinkCatalogMedicineAction: vi.fn(),
  searchCatalogAction: vi.fn(),
  importReferenceCatalogAction: vi.fn(),
}));

vi.mock("@/services/actions/medicines.action", () => ({
  lookupMedicinesAction: (...args: unknown[]) => mockLookup(...args),
  scanMedicineBarcodeAction: (...args: unknown[]) => mockScanMed(...args),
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
  createMedicineAction: (...args: unknown[]) => mockCreateMed(...args),
  addMedicineBarcodeAction: vi.fn(),
}));

vi.mock("@/services/actions/purchases.action", () => ({
  approvePurchaseAction: vi.fn(),
  cancelPurchaseAction: vi.fn(),
  rejectPurchaseAction: vi.fn(),
  createOcrJobAction: vi.fn(),
  createPurchaseAction: (...args: unknown[]) => mockCreatePurchase(...args),
  getPurchaseAction: vi.fn(),
  getPurchasesAction: vi.fn().mockResolvedValue({
    ok: true,
    data: {
      data: {
        data: [],
        count: 0,
        meta: { page: 1, limit: 25, total: 0, totalPages: 1 },
      },
    },
  }),
  updatePurchaseAction: vi.fn(),
  getPurchaseReturnsAction: vi.fn(),
  getSupplierCreditsAction: vi.fn(),
  verifyPurchaseReturnAction: vi.fn(),
  createPurchaseReturnAction: vi.fn(),
  approvePurchaseReturnAction: vi.fn(),
  rejectPurchaseReturnAction: vi.fn(),
}));

vi.mock("@/services/utils/helpers/alerts", () => ({
  notify: {
    success: (...args: unknown[]) => mockNotifySuccess(...args),
    error: (...args: unknown[]) => mockNotifyError(...args),
    apiError: vi.fn(),
  },
  confirmDialog: vi.fn().mockResolvedValue(true),
}));

const BRANCH_ID = "507f1f77bcf86cd799439011";
const SUPPLIER_ID = "507f1f77bcf86cd799439077";
const EXISTING_MED_ID = "507f1f77bcf86cd799439091";
const NEW_MED_BARCODE_ID = "507f1f77bcf86cd799439092";
const NEW_MED_SEARCH_ID = "507f1f77bcf86cd799439093";

const makeStaffStore = () =>
  configureStore({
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
          _id: "507f1f77bcf86cd799439002",
          fullName: "Staff Pharmacist",
          email: "staff@test.com",
          role: "staff" as const,
          status: "active" as const,
          permissions: {
            canProcessReturns: false,
            canApplyDiscounts: false,
            maxDiscountBps: 0,
            canApprovePurchases: false,
            canRecordDrawerExpenses: false,
            canPerformStockAdjustments: false,
            canCreatePurchases: true,
          },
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

const renderPurchases = () =>
  render(
    <Provider store={makeStaffStore()}>
      <LocaleProvider locale="en" dict={en}>
        <PurchasesView
          initial={{
            data: [],
            count: 0,
            meta: { page: 1, limit: 25, total: 0, totalPages: 1 },
          }}
          suppliers={[
            { _id: SUPPLIER_ID, name: "United Pharma", status: "active" },
          ]}
        />
      </LocaleProvider>
    </Provider>,
  );

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Purchase Invoice — Medicine Addition & Saving Flow", () => {
  it("combines existing scanned medicine + newly created barcode medicine (as Staff) without losing items and saves valid medicineIds", async () => {
    mockScanMed
      .mockResolvedValueOnce({
        ok: true,
        data: {
          data: {
            exists: true,
            parsed: {
              raw: "6221010101018",
              normalized: "6221010101018",
              barcode: "6221010101018",
              gtin: null,
              isValidChecksum: true,
              batchNumber: "EX-01",
              expiryDate: "2028-05-01",
              isExpired: false,
              serialNumber: null,
              format: "ean13",
              isGs1: false,
              warnings: [],
              errors: [],
            },
            medicine: {
              _id: EXISTING_MED_ID,
              scope: "global",
              brandName: "Panadol Extra",
              barcode: "6221010101018",
              unitOfMeasurement: "box",
              defaultPurchasePriceMinor: 3500,
              defaultSellingPriceMinor: 4500,
              status: "active",
            },
            barcodeRecord: null,
            packageUnit: "box",
            conversionFactor: 1,
          },
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        data: {
          data: {
            exists: false,
            parsed: {
              raw: "6229999888877",
              normalized: "6229999888877",
              barcode: "6229999888877",
              gtin: null,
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
            medicine: null,
            barcodeRecord: null,
            packageUnit: null,
            conversionFactor: 1,
            externalSuggestions: [],
          },
        },
      });

    mockCreateMed.mockResolvedValueOnce({
      ok: true,
      data: {
        data: {
          _id: NEW_MED_BARCODE_ID,
          scope: "tenant",
          brandName: "NewLife Vit C",
          barcode: "6229999888877",
          unitOfMeasurement: "box",
          defaultPurchasePriceMinor: 6000,
          defaultSellingPriceMinor: 8000,
          status: "active",
        },
      },
    });

    mockCreatePurchase.mockResolvedValueOnce({
      ok: true,
      data: { data: { _id: "507f1f77bcf86cd799439099" } },
    });

    renderPurchases();
    fireEvent.click(screen.getByText("Manual Purchase Invoice"));

    // Select supplier
    const selects = screen.getAllByRole("combobox");
    fireEvent.change(selects[1], { target: { value: SUPPLIER_ID } });

    // 1. Scan existing medicine
    const scanBar = screen.getByPlaceholderText(/add directly to purchase invoice/i);
    fireEvent.change(scanBar, { target: { value: "6221010101018" } });
    fireEvent.keyDown(scanBar, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getByDisplayValue("Panadol Extra")).toBeInTheDocument();
    });

    // 2. Scan unknown barcode -> opens UnknownBarcodeDialog -> Staff creates new medicine
    fireEvent.change(scanBar, { target: { value: "6229999888877" } });
    fireEvent.keyDown(scanBar, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getByText("Create New Medicine")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText("Create New Medicine"));

    const dialog = screen.getByRole("dialog");
    const brandInput = dialog.querySelector(
      'input[name="brandName"]',
    ) as HTMLInputElement;
    expect(brandInput).toBeTruthy();
    fireEvent.change(brandInput, { target: { value: "NewLife Vit C" } });
    const modalSaveButtons = screen.getAllByRole("button", { name: /^Save$/i });
    fireEvent.click(modalSaveButtons[modalSaveButtons.length - 1]);

    await waitFor(() => {
      expect(mockCreateMed).toHaveBeenCalledTimes(1);
      // Both Row #1 (existing) and Row #2 (newly created) remain intact!
      expect(screen.getByDisplayValue("Panadol Extra")).toBeInTheDocument();
      expect(screen.getByDisplayValue("NewLife Vit C")).toBeInTheDocument();
    });

    // 3. Save Purchase Invoice -> verifies both real MongoDB ObjectIds are sent!
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));

    await waitFor(() => {
      expect(mockCreatePurchase).toHaveBeenCalledTimes(1);
    });
    const payload = mockCreatePurchase.mock.calls[0][0];
    expect(payload.idempotencyKey).toBeTruthy();
    expect(payload.items).toHaveLength(2);
    expect(payload.items[0].medicineId).toBe(EXISTING_MED_ID);
    expect(payload.items[1].medicineId).toBe(NEW_MED_BARCODE_ID);
  });

  it("allows creating a new medicine directly from MedicinePicker search when not found and links its _id to that row without losing entered row data", async () => {
    mockLookup.mockResolvedValue({ ok: true, data: { data: [] } });
    mockCreateMed.mockResolvedValueOnce({
      ok: true,
      data: {
        data: {
          _id: NEW_MED_SEARCH_ID,
          scope: "tenant",
          brandName: "Cataflam 50mg",
          unitOfMeasurement: "box",
          defaultPurchasePriceMinor: 4200,
          defaultSellingPriceMinor: 5500,
          status: "active",
        },
      },
    });
    mockCreatePurchase.mockResolvedValueOnce({
      ok: true,
      data: { data: { _id: "507f1f77bcf86cd799439098" } },
    });

    renderPurchases();
    fireEvent.click(screen.getByText("Manual Purchase Invoice"));

    // Select supplier & enter custom row data BEFORE creating the medicine
    const selects = screen.getAllByRole("combobox");
    fireEvent.change(selects[1], { target: { value: SUPPLIER_ID } });

    const priceInput = screen.getAllByPlaceholderText("0.00")[0];
    fireEvent.change(priceInput, { target: { value: "48.50" } });

    // Search non-existent medicine in MedicinePicker
    const pickerInput = screen.getByPlaceholderText(/Search medicine by name or barcode/i);
    fireEvent.focus(pickerInput);
    fireEvent.change(pickerInput, { target: { value: "Cataflam 50mg" } });

    const createBtn = await screen.findByText(/Create new medicine "Cataflam 50mg"/i);
    fireEvent.click(createBtn);

    // Save in QuickCreateMedicineModal (brandName already prefilled!)
    await waitFor(() => {
      const dialog = screen.getByRole("dialog");
      const brandInput = dialog.querySelector(
        'input[name="brandName"]',
      ) as HTMLInputElement;
      expect(brandInput?.value).toBe("Cataflam 50mg");
    });
    const saveButtons = screen.getAllByRole("button", { name: /^Save$/i });
    fireEvent.click(saveButtons[saveButtons.length - 1]);

    await waitFor(() => {
      expect(mockCreateMed).toHaveBeenCalledTimes(1);
      // Previously typed purchase price (48.50) is preserved!
      expect(screen.getByDisplayValue("48.50")).toBeInTheDocument();
    });

    // Save purchase invoice -> valid persisted _id sent!
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));
    await waitFor(() => {
      expect(mockCreatePurchase).toHaveBeenCalledTimes(1);
    });
    expect(mockCreatePurchase.mock.calls[0][0].items[0].medicineId).toBe(
      NEW_MED_SEARCH_ID,
    );
    expect(mockCreatePurchase.mock.calls[0][0].items[0].unitPurchasePriceMinor).toBe(
      4850,
    );
  });

  it("blocks saving when a row has typed text without a persisted medicineId and clearly identifies the row", async () => {
    mockLookup.mockResolvedValue({ ok: true, data: { data: [] } });
    renderPurchases();
    fireEvent.click(screen.getByText("Manual Purchase Invoice"));

    const selects = screen.getAllByRole("combobox");
    fireEvent.change(selects[1], { target: { value: SUPPLIER_ID } });

    const pickerInput = screen.getByPlaceholderText(/Search medicine by name or barcode/i);
    fireEvent.focus(pickerInput);
    fireEvent.change(pickerInput, { target: { value: "Unsaved Med" } });

    const priceInput = screen.getAllByPlaceholderText("0.00")[0];
    fireEvent.change(priceInput, { target: { value: "20.00" } });

    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));

    await waitFor(() => {
      expect(mockNotifyError).toHaveBeenCalledWith(
        expect.stringContaining("Row #1 (Unsaved Med)"),
      );
    });
    expect(mockCreatePurchase).not.toHaveBeenCalled();
  });
});
