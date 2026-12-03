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
import SalesView from "../SalesView";
import type { SaleInvoice } from "@/services/types/sale_interface";

const mockLookupMedicines = vi.fn();
const mockSearchReturnableSales = vi.fn();
const mockGetSale = vi.fn();
const mockCreateSalesReturn = vi.fn();
const mockGetSales = vi.fn();
const mockGetSalesReturns = vi.fn();
const mockNotifySuccess = vi.fn();
const mockNotifyError = vi.fn();
const mockNotifyApiError = vi.fn();

vi.mock("@/services/actions/medicines.action", () => ({
  lookupMedicinesAction: (...args: unknown[]) => mockLookupMedicines(...args),
  searchBarcodesAction: vi.fn().mockResolvedValue({ ok: true, data: { data: [] } }),
}));

vi.mock("@/services/actions/sales.action", () => ({
  getSalesAction: (...args: unknown[]) => mockGetSales(...args),
  getSalesReturnsAction: (...args: unknown[]) => mockGetSalesReturns(...args),
  getSaleAction: (...args: unknown[]) => mockGetSale(...args),
  createSalesReturnAction: (...args: unknown[]) =>
    mockCreateSalesReturn(...args),
  searchReturnableSalesAction: (...args: unknown[]) =>
    mockSearchReturnableSales(...args),
  verifySalesReturnAction: vi.fn(),
  getReturnInspectionsAction: vi
    .fn()
    .mockResolvedValue({ ok: true, data: { data: [] } }),
  resolveReturnInspectionAction: vi.fn(),
}));

vi.mock("@/services/utils/helpers/alerts", () => ({
  notify: {
    success: (...args: unknown[]) => mockNotifySuccess(...args),
    error: (...args: unknown[]) => mockNotifyError(...args),
    apiError: (...args: unknown[]) => mockNotifyApiError(...args),
  },
}));

const BRANCH_ID = "507f1f77bcf86cd799439011";
const MED_ID = "507f1f77bcf86cd799439022";
const SALE_ID = "507f1f77bcf86cd799439033";
const ITEM_ID = "507f1f77bcf86cd799439044";

const SAMPLE_INVOICE: SaleInvoice = {
  _id: SALE_ID,
  invoiceNumber: "INV-2026-0099",
  branchId: BRANCH_ID,
  branch: { _id: BRANCH_ID, name: "Main Branch" },
  cashier: { _id: "507f1f77bcf86cd799439001", fullName: "Owner Admin" },
  customer: {
    name: "Mona Hassan",
    customerType: "individual",
    phone: "+201099998888",
  },
  soldAt: "2026-12-01T14:30:00.000Z",
  subtotalMinor: 9000,
  discountMinor: 0,
  totalMinor: 9000,
  cashReceivedMinor: 9000,
  changeReturnedMinor: 0,
  paymentMethod: "cash",
  status: "partially_returned",
  items: [
    {
      _id: ITEM_ID,
      medicineId: MED_ID,
      medicineName: "Panadol Extra 500mg",
      scannedBarcode: "6221234567890",
      quantity: 5,
      returnedQuantity: 2,
      remainingReturnable: 3,
      unitPriceMinor: 1800,
      unitSellingPriceMinor: 1800,
      discountMinor: 0,
      lineTotalMinor: 9000,
    },
  ],
};

const renderSalesView = () => {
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
        <SalesView
          initialSales={{
            count: 1,
            data: [SAMPLE_INVOICE],
            meta: { page: 1, limit: 25, total: 1, totalPages: 1 },
          }}
          initialReturns={{
            count: 0,
            data: [],
            meta: { page: 1, limit: 25, total: 0, totalPages: 1 },
          }}
        />
      </LocaleProvider>
    </Provider>,
  );
};

describe("Return Invoice Medicine Search & Single-Flight Return Submission", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("disambiguates medicines by name, retrieves eligible sales history by medicineId, highlights item, and emits a single toast on rapid double-submit", async () => {
    mockLookupMedicines.mockResolvedValue({
      ok: true,
      data: {
        data: [
          {
            _id: MED_ID,
            brandName: "Panadol Extra",
            brandNameAr: "بانادول إكسترا",
            genericName: "Paracetamol",
            concentration: "500mg",
            dosageForm: "Tablet",
            barcode: "6221234567890",
            status: "active",
            unitOfMeasurement: "box",
          },
          {
            _id: "507f1f77bcf86cd799439099",
            brandName: "Panadol Advance",
            brandNameAr: "بانادول أدفانس",
            genericName: "Paracetamol",
            concentration: "500mg",
            dosageForm: "Tablet",
            barcode: "6221234567891",
            status: "active",
            unitOfMeasurement: "box",
          },
        ],
      },
    });

    mockSearchReturnableSales.mockResolvedValue({
      ok: true,
      data: {
        data: {
          count: 1,
          matches: [
            {
              invoice: SAMPLE_INVOICE,
              matchedItems: SAMPLE_INVOICE.items!,
            },
          ],
        },
      },
    });

    mockGetSale.mockResolvedValue({
      ok: true,
      data: { data: SAMPLE_INVOICE },
    });

    let resolveReturn!: (val: unknown) => void;
    mockCreateSalesReturn.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveReturn = resolve;
        }),
    );
    mockGetSales.mockResolvedValue({
      ok: true,
      data: {
        data: {
          count: 1,
          data: [SAMPLE_INVOICE],
          meta: { page: 1, limit: 25, total: 1, totalPages: 1 },
        },
      },
    });
    mockGetSalesReturns.mockResolvedValue({
      ok: true,
      data: {
        data: {
          count: 0,
          data: [],
          meta: { page: 1, limit: 25, total: 0, totalPages: 1 },
        },
      },
    });

    renderSalesView();

    // Open Find Sale to Return modal
    fireEvent.click(screen.getByRole("button", { name: en["return.findSaleTitle"] }));

    // Type medicine name to search disambiguated candidates
    const medInput = screen.getByPlaceholderText(
      en["return.medicineSearchPlaceholder"],
    );
    fireEvent.change(medInput, { target: { value: "Panadol" } });

    await waitFor(() => {
      expect(mockLookupMedicines).toHaveBeenCalledWith({
        q: "Panadol",
        includeArchived: true,
        limit: 12,
      });
    });

    // Both candidates appear — neither is auto-selected
    expect(await screen.findByText("Panadol Extra")).toBeInTheDocument();
    expect(screen.getByText("Panadol Advance")).toBeInTheDocument();

    // Select Panadol Extra -> queries sales history by persistent medicineId
    fireEvent.click(screen.getByText("Panadol Extra"));

    await waitFor(() => {
      expect(mockSearchReturnableSales).toHaveBeenCalledWith(
        expect.objectContaining({
          medicineId: MED_ID,
          branchId: BRANCH_ID,
        }),
      );
    });

    // Sales history row shows invoice #, customer, sold/returned/remaining quantities
    expect(await screen.findByText("Mona Hassan")).toBeInTheDocument();
    expect(
      screen.getByText(`${en["return.returnableQty"]}: 3`),
    ).toBeInTheDocument();

    // Click Process Return -> opens return modal with highlighted item
    const processBtns = screen.getAllByRole("button", {
      name: en["return.processReturn"],
    });
    fireEvent.click(processBtns[processBtns.length - 1]);

    expect(
      await screen.findByText(en["return.searchedItemBadge"]),
    ).toBeInTheDocument();

    // Enter return qty = 2 and reason, then rapid double-submit
    const qtyInput = screen.getByRole("spinbutton");
    fireEvent.change(qtyInput, { target: { value: "2" } });
    const reasonInput = screen.getByPlaceholderText(`${en["return.reason"]} *`);
    fireEvent.change(reasonInput, { target: { value: "Customer changed mind" } });

    const form = reasonInput.closest("form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);

    // Single-flight lock prevents duplicate return API call
    await waitFor(() => {
      expect(mockCreateSalesReturn).toHaveBeenCalledTimes(1);
    });

    resolveReturn({ ok: true, data: { data: { _id: "ret-1" } } });

    await waitFor(() => {
      expect(mockNotifySuccess).toHaveBeenCalledTimes(1);
      expect(mockNotifySuccess).toHaveBeenCalledWith(en["return.success"]);
    });
  });
});
