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

const mockScanCatalog = vi.fn();
const mockConfirmLink = vi.fn();
const mockCreatePurchase = vi.fn();
const mockNotifyError = vi.fn();
const mockNotifySuccess = vi.fn();

vi.mock("@/services/actions/catalog.action", () => ({
  scanCatalogBarcodeAction: (...args: unknown[]) => mockScanCatalog(...args),
  confirmLinkCatalogMedicineAction: (...args: unknown[]) => mockConfirmLink(...args),
  searchCatalogAction: vi.fn(),
  importReferenceCatalogAction: vi.fn(),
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
  createMedicineAction: vi.fn(),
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
const PERSISTED_MED_ID = "507f1f77bcf86cd7994390aa";
const EXISTING_MED_ID = "507f1f77bcf86cd7994390bb";

const makeParsed = (code: string) => ({
  raw: code,
  normalized: code,
  barcode: code,
  format: "ean13" as const,
  isGs1: false,
  gtin: null,
  batchNumber: null,
  expiryDate: null,
  serialNumber: null,
  isValidChecksum: true,
  isExpired: false,
  warnings: [],
  errors: [],
});

const renderWorkbench = () => {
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
        <PurchasesView
          initial={{
            data: [],
            count: 0,
            meta: { page: 1, limit: 25, total: 0, totalPages: 1 },
          }}
          suppliers={[{ _id: SUPPLIER_ID, name: "United Pharma", status: "active" }]}
        />
      </LocaleProvider>
    </Provider>,
  );

  fireEvent.click(
    screen.getByRole("button", { name: /manual purchase invoice/i }),
  );
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Purchase Scanner Confirmation & Data Transfer + Ambiguous Duplicate Barcodes", () => {
  it("never auto-selects ambiguous duplicate barcodes and sends catalogRefId on confirmation", async () => {
    mockScanCatalog.mockResolvedValueOnce({
      ok: true,
      data: {
        data: {
          barcode: "4006381333931",
          parsed: makeParsed("4006381333931"),
          status: "ambiguous_catalog",
          ambiguous: true,
          tenantMedicine: null,
          catalogMatches: [
            {
              _id: "507f1f77bcf86cd7994390c1",
              source: "eg_drugs",
              sourceId: "1001",
              nameEn: "Panadol Advance 24 tabs",
              nameAr: "بنادول أدفانس 24 قرص",
              activeIngredient: "Paracetamol",
              manufacturer: "GSK",
              dosageForm: "Tablets",
              unitsPerPackage: 2,
              isStripBased: true,
              stripsPerPack: 2,
              packagingType: "strip_pack",
              referencePriceMinor: 3900,
              barcode: "4006381333931",
              hasDuplicateBarcode: true,
            },
            {
              _id: "507f1f77bcf86cd7994390c2",
              source: "eg_drugs",
              sourceId: "1002",
              nameEn: "Panadol Extra 24 tabs",
              nameAr: "بنادول إكسترا 24 قرص",
              activeIngredient: "Paracetamol + Caffeine",
              manufacturer: "GSK",
              dosageForm: "Tablets",
              unitsPerPackage: 3,
              isStripBased: true,
              stripsPerPack: 3,
              packagingType: "strip_pack",
              referencePriceMinor: 9000,
              barcode: "4006381333931",
              hasDuplicateBarcode: true,
            },
          ],
          warnings: [],
        },
      },
    });

    mockConfirmLink.mockResolvedValueOnce({
      ok: true,
      data: {
        data: {
          action: "created",
          created: true,
          linkedBarcode: "4006381333931",
          medicine: {
            _id: PERSISTED_MED_ID,
            brandName: "Panadol Extra 24 tabs",
            brandNameAr: "بنادول إكسترا 24 قرص",
            manufacturer: "GSK",
            dosageForm: "Tablets",
            unitOfMeasurement: "box",
            isStripBased: true,
            stripsPerPack: 3,
            packagingType: "strip_pack",
            defaultSellingPriceMinor: 9000,
            barcode: "4006381333931",
            status: "active",
            scope: "tenant",
          },
        },
      },
    });

    renderWorkbench();

    const scanInput = screen.getByPlaceholderText(en["scanner.purchaseScanBar"]);
    fireEvent.change(scanInput, { target: { value: "4006381333931" } });
    fireEvent.keyDown(scanInput, { key: "Enter", code: "Enter" });

    await waitFor(() => {
      expect(screen.getByText(/2 medicines share this barcode/i)).toBeInTheDocument();
    });

    const confirmBtn = screen.getByRole("button", {
      name: /confirm & link to invoice/i,
    });
    expect(confirmBtn).toBeDisabled();

    fireEvent.click(screen.getByText("Panadol Extra 24 tabs"));
    expect(confirmBtn).not.toBeDisabled();

    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(mockConfirmLink).toHaveBeenCalledWith(
        expect.objectContaining({
          catalogRefId: "507f1f77bcf86cd7994390c2",
          brandName: "Panadol Extra 24 tabs",
          barcode: "4006381333931",
          isStripBased: true,
          stripsPerPack: 3,
        }),
      );
    });

    // Verify modal closed & purchase row immediately shows populated medicine + strip badge + selling price!
    await waitFor(() => {
      expect(screen.getByDisplayValue("Panadol Extra 24 tabs")).toBeInTheDocument();
      expect(screen.getByDisplayValue("90.00")).toBeInTheDocument();
      expect(screen.getByText(/3 strips\/pack · 3 strips total/i)).toBeInTheDocument();
    });
  });

  it("transfers edited fields of an existing scanned medicine into the purchase row and saves real medicineId", async () => {
    mockScanCatalog.mockResolvedValueOnce({
      ok: true,
      data: {
        data: {
          status: "tenant_matched",
          barcode: "6221048001112",
          ambiguous: false,
          parsed: makeParsed("6221048001112"),
          tenantMedicine: {
            _id: EXISTING_MED_ID,
            scope: "tenant",
            brandName: "Old Name 500mg",
            brandNameAr: "الاسم القديم",
            manufacturer: "Old Co",
            dosageForm: "Tablets",
            concentration: "500mg",
            barcode: "6221048001112",
            isStripBased: true,
            stripsPerPack: 3,
            packagingType: "strip_pack",
            defaultPurchasePriceMinor: 6000,
            defaultSellingPriceMinor: 9000,
            status: "active",
          },
          catalogMatches: [],
          warnings: [],
        },
      },
    });

    mockConfirmLink.mockResolvedValueOnce({
      ok: true,
      data: {
        data: {
          action: "linked",
          created: false,
          linkedBarcode: "6221048001112",
          medicine: {
            _id: EXISTING_MED_ID,
            scope: "tenant",
            brandName: "Updated Medicine A 30 tabs",
            brandNameAr: "دواء معدل أ",
            manufacturer: "Updated Pharma",
            dosageForm: "Tablets",
            concentration: "500mg",
            barcode: "6221048001112",
            isStripBased: true,
            stripsPerPack: 3,
            packagingType: "strip_pack",
            defaultPurchasePriceMinor: 6000,
            defaultSellingPriceMinor: 9000,
            status: "active",
          },
        },
      },
    });

    renderWorkbench();

    const scanInput = screen.getByPlaceholderText(en["scanner.purchaseScanBar"]);
    fireEvent.change(scanInput, { target: { value: "6221048001112" } });
    fireEvent.keyDown(scanInput, { key: "Enter", code: "Enter" });

    // Review modal opens prefilled with existing medicine
    const brandInput = await screen.findByDisplayValue("Old Name 500mg");
    fireEvent.change(brandInput, { target: { value: "Updated Medicine A 30 tabs" } });

    const mfgInput = screen.getByDisplayValue("Old Co");
    fireEvent.change(mfgInput, { target: { value: "Updated Pharma" } });

    fireEvent.click(
      screen.getByRole("button", { name: /confirm & link to invoice/i }),
    );

    await waitFor(() => {
      expect(mockConfirmLink).toHaveBeenCalledWith(
        expect.objectContaining({
          existingMedicineId: EXISTING_MED_ID,
          brandName: "Updated Medicine A 30 tabs",
          manufacturer: "Updated Pharma",
          isStripBased: true,
          stripsPerPack: 3,
        }),
      );
    });

    // Edited values appear immediately on the purchase row without manual re-entry
    await waitFor(() => {
      expect(
        screen.getByDisplayValue("Updated Medicine A 30 tabs"),
      ).toBeInTheDocument();
      expect(screen.getByText("Updated Pharma")).toBeInTheDocument();
      expect(screen.getByDisplayValue("60.00")).toBeInTheDocument();
      expect(screen.getByDisplayValue("90.00")).toBeInTheDocument();
    });
  });
});
