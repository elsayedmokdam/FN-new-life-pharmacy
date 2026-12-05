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

    // Selling Price only (90.00) without Purchase Price or Discount MUST be rejected!
    fireEvent.click(confirmBtn);
    await waitFor(() => {
      expect(mockNotifyError).toHaveBeenCalledWith(
        en["purchase.scannerPricing.errPurchaseOrDiscountRequired"],
      );
      expect(mockConfirmLink).not.toHaveBeenCalled();
    });

    // Mode 1 (%): Default is Percentage (%) mode -> enter 25% -> auto-calculates Purchase Price 67.50 & Discount EGP 22.50!
    const discountInput = screen.getByTestId("scanner-discount-input");
    fireEvent.change(discountInput, { target: { value: "25" } });
    expect(screen.getByTestId("scanner-purchase-price-input")).toHaveValue(
      "67.50",
    );
    expect(
      screen.getByTestId("scanner-discount-amount-readonly"),
    ).toHaveTextContent("22.50");
    expect(
      screen.getByTestId("scanner-discount-pct-readonly"),
    ).toHaveTextContent("25.00%");

    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(mockConfirmLink).toHaveBeenCalledWith(
        expect.objectContaining({
          catalogRefId: "507f1f77bcf86cd7994390c2",
          brandName: "Panadol Extra 24 tabs",
          barcode: "4006381333931",
          isStripBased: true,
          stripsPerPack: 3,
          pricingSource: "barcode_scan",
          defaultSellingPriceMinor: 9000,
          defaultPurchasePriceMinor: 6750,
          pharmacistDiscountMinor: 2250,
          pharmacistDiscountType: "percent",
          pharmacistDiscountPctBps: 2500,
        }),
      );
    });

    // Verify modal closed & purchase row immediately shows populated medicine + strip badge + synchronized % pricing!
    await waitFor(() => {
      expect(screen.getByDisplayValue("Panadol Extra 24 tabs")).toBeInTheDocument();
      expect(screen.getByTestId("row-0-scanner-selling")).toHaveValue("90.00");
      expect(screen.getByTestId("row-0-scanner-purchase")).toHaveValue("67.50");
      expect(screen.getByTestId("row-0-scanner-discount")).toHaveValue("25.00");
      expect(
        screen.getByTestId("row-0-scanner-discount-secondary"),
      ).toHaveTextContent("22.50");
      expect(screen.getByText(/3 strips\/pack · 3 strips total/i)).toBeInTheDocument();
    });
  });

  it("transfers edited fields of an existing scanned medicine into the purchase row, supports switching % <-> EGP modes in workbench, and saves valid scanner pricing without double-discounting", async () => {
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

    mockCreatePurchase.mockResolvedValueOnce({
      ok: true,
      data: { data: { _id: "507f1f77bcf86cd7994390ee" } },
    });

    renderWorkbench();

    const scanInput = screen.getByPlaceholderText(en["scanner.purchaseScanBar"]);
    fireEvent.change(scanInput, { target: { value: "6221048001112" } });
    fireEvent.keyDown(scanInput, { key: "Enter", code: "Enter" });

    // Review modal opens prefilled with existing medicine (Purchase 60.00, Selling 90.00) -> auto-derived 33.33% & 30.00 EGP
    const brandInput = await screen.findByDisplayValue("Old Name 500mg");
    expect(screen.getByTestId("scanner-discount-input")).toHaveValue("33.33");
    expect(
      screen.getByTestId("scanner-discount-amount-readonly"),
    ).toHaveTextContent("30.00");
    expect(
      screen.getByTestId("scanner-discount-pct-readonly"),
    ).toHaveTextContent("33.33%");

    // Switch selector in modal to Fixed Amount (EGP) -> discount input displays 30.00
    fireEvent.click(screen.getByTestId("scanner-mode-amount"));
    expect(screen.getByTestId("scanner-discount-input")).toHaveValue("30.00");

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
          pricingSource: "barcode_scan",
          defaultSellingPriceMinor: 9000,
          defaultPurchasePriceMinor: 6000,
          pharmacistDiscountMinor: 3000,
          pharmacistDiscountType: "amount",
          pharmacistDiscountPctBps: 3333,
        }),
      );
    });

    // Edited values appear immediately on the purchase row in EGP mode
    await waitFor(() => {
      expect(
        screen.getByDisplayValue("Updated Medicine A 30 tabs"),
      ).toBeInTheDocument();
      expect(screen.getByText("Updated Pharma")).toBeInTheDocument();
      expect(screen.getByTestId("row-0-scanner-purchase")).toHaveValue("60.00");
      expect(screen.getByTestId("row-0-scanner-selling")).toHaveValue("90.00");
      expect(screen.getByTestId("row-0-scanner-discount")).toHaveValue("30.00");
      expect(
        screen.getByTestId("row-0-scanner-discount-secondary"),
      ).toHaveTextContent("33.33%");
    });

    // Select supplier
    const selects = screen.getAllByRole("combobox");
    fireEvent.change(selects[1], { target: { value: SUPPLIER_ID } });

    // Editing Purchase > Selling on the workbench row blocks saving!
    fireEvent.change(screen.getByTestId("row-0-scanner-purchase"), {
      target: { value: "95.00" },
    });
    expect(screen.getByTestId("row-0-scanner-discount")).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));
    await waitFor(() => {
      expect(mockNotifyError).toHaveBeenCalledWith(
        expect.stringContaining(
          en["purchase.scannerPricing.errPurchaseExceedsSelling"],
        ),
      );
      expect(mockCreatePurchase).not.toHaveBeenCalled();
    });

    // Switch workbench row to Fixed Amount (20.00 EGP) -> Selling 90 -> Purchase 70; update Selling to 100 -> Purchase 80 (20.00%)
    fireEvent.change(screen.getByTestId("row-0-scanner-discount"), {
      target: { value: "20.00" },
    });
    expect(screen.getByTestId("row-0-scanner-purchase")).toHaveValue("70.00");

    fireEvent.change(screen.getByTestId("row-0-scanner-selling"), {
      target: { value: "100.00" },
    });
    expect(screen.getByTestId("row-0-scanner-purchase")).toHaveValue("80.00");
    expect(
      screen.getByTestId("row-0-scanner-discount-secondary"),
    ).toHaveTextContent("20.00%");

    // Switch workbench row to % mode -> converts to 20.00%, enter 25% -> Purchase 75.00, secondary 25.00 EGP
    fireEvent.click(screen.getByTestId("row-0-scanner-mode-percent"));
    expect(screen.getByTestId("row-0-scanner-discount")).toHaveValue("20.00");
    fireEvent.change(screen.getByTestId("row-0-scanner-discount"), {
      target: { value: "25" },
    });
    expect(screen.getByTestId("row-0-scanner-purchase")).toHaveValue("75.00");
    expect(
      screen.getByTestId("row-0-scanner-discount-secondary"),
    ).toHaveTextContent("25.00");

    // Save purchase invoice -> sends consistent minor units + % metadata with discountValue: 0 (no double-discounting!)
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));
    await waitFor(() => {
      expect(mockCreatePurchase).toHaveBeenCalledTimes(1);
    });
    expect(mockCreatePurchase.mock.calls[0][0].items[0]).toMatchObject({
      medicineId: EXISTING_MED_ID,
      sellingPriceMinor: 10000,
      unitPurchasePriceMinor: 7500,
      pharmacistDiscountMinor: 2500,
      pharmacistDiscountType: "percent",
      pharmacistDiscountPctBps: 2500,
      pricingSource: "barcode_scan",
      discountType: "percent",
      discountValue: 0,
    });
  });
});
