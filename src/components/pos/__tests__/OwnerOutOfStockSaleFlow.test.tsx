import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { ar, en } from "@/i18n/dictionaries";
import PosView from "../PosView";

const mockCreateSale = vi.fn();
const mockSmartSearch = vi.fn();
const mockConfirmLink = vi.fn();

const BRANCH_ID = "507f1f77bcf86cd799439011";
const MED_ID = "507f1f77bcf86cd799439022";
const CATALOG_ID = "507f1f77bcf86cd799439033";

let mockReduxState: any = {};

vi.mock("@/redux/store/hooks", () => ({
  useAppSelector: (selector: (s: any) => any) => selector(mockReduxState),
  useAppDispatch: () => vi.fn(),
}));

vi.mock("@/services/actions/sales.action", () => ({
  createSaleAction: (...args: unknown[]) => mockCreateSale(...args),
  posScanBarcodeAction: vi.fn(),
  posSmartSearchAction: (...args: unknown[]) => mockSmartSearch(...args),
}));

vi.mock("@/services/actions/catalog.action", () => ({
  confirmLinkCatalogMedicineAction: (...args: unknown[]) =>
    mockConfirmLink(...args),
}));

vi.mock("@/services/actions/medicines.action", () => ({
  lookupMedicinesAction: vi.fn(async () => ({ ok: true, data: { data: [] } })),
}));

vi.mock("@/services/actions/customers.action", () => ({
  createCustomerAction: vi.fn(),
  getCustomersAction: vi.fn(async () => ({
    ok: true,
    data: { data: { data: [] } },
  })),
}));

vi.mock("@/services/actions/delivery.action", () => ({
  listAssignableDeliveryPersonnelAction: vi.fn(async () => ({
    ok: true,
    data: { data: [] },
  })),
}));

vi.mock("@/services/actions/shifts.action", () => ({
  getCurrentShiftAction: vi.fn(async () => ({ ok: true, data: { data: null } })),
}));

vi.mock("@/hooks/useAutoSaveDraft", () => ({
  useAutoSaveDraft: () => ({
    status: "idle",
    hasRestorableDraft: false,
    restorableDraft: null,
    restoreDraft: vi.fn(),
    dismissDraft: vi.fn(),
    clearDraftOnSuccess: vi.fn(),
  }),
}));

vi.mock("@/hooks/useSubscriptionFeature", () => ({
  useSubscriptionFeature: () => ({ allowed: true, reason: null }),
}));

vi.mock("@/hooks/usePharmacyBranding", () => ({
  usePharmacyBranding: () => ({
    displayName: "New Life Pharmacy",
    commercialName: "New Life Pharmacy",
    logoUrl: null,
  }),
}));

vi.mock("@/services/utils/helpers/alerts", () => ({
  notify: {
    success: vi.fn(),
    error: vi.fn(),
    apiError: vi.fn(),
  },
}));

function renderPos(role: "owner" | "staff", locale: "ar" | "en" = "ar") {
  window.sessionStorage.clear();
  mockReduxState = {
    ui: {
      selectedBranchId: BRANCH_ID,
      currency: "EGP",
      privacy: false,
    },
    user: {
      profile: {
        _id: "507f1f77bcf86cd799439099",
        fullName: role === "owner" ? "Dr. Owner" : "Staff Cashier",
        email: role === "owner" ? "owner@pharma.test" : "staff@pharma.test",
        role,
        permissions:
          role === "owner"
            ? {}
            : {
                canCreateSales: true,
                canApplyDiscounts: false,
                canCreateMedicines: false,
              },
      },
      branches: [{ _id: BRANCH_ID, name: "Main Branch" }],
      pharmacyProfile: null,
      subscription: null,
      workspaceVisibility: null,
    },
  };

  return render(
    <LocaleProvider locale={locale} dict={locale === "ar" ? ar : en}>
      <PosView
        initialBranchId={BRANCH_ID}
        initialShift={
          {
            _id: "507f1f77bcf86cd799439088",
            branchId: BRANCH_ID,
            status: "open",
            branch: { _id: BRANCH_ID, name: "Main Branch" },
          } as any
        }
      />
    </LocaleProvider>,
  );
}

describe("Owner-Only Out-of-Stock Sales Confirmation Flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows Arabic confirmation dialog for Owner on partial stock, preserves invoice on cancel, and completes SAME invoice on confirm", async () => {
    mockSmartSearch.mockResolvedValue({
      ok: true,
      data: {
        data: {
          query: "Augmentin",
          exactInBranch: [
            {
              _id: MED_ID,
              brandName: "Augmentin 1g",
              availableQuantity: 3,
              sellingPriceMinor: 10_000,
              isStripBased: false,
              stripsPerPack: 1,
              matchType: "exact",
              sellable: true,
            },
          ],
          outOfStockInBranch: [],
          similarInBranch: [],
          availableInOtherBranches: [],
          referenceOnly: [],
          catalogSearched: false,
        },
      },
    });

    const shortage409 = {
      ok: false,
      error: {
        status: 409,
        message: "Insufficient stock",
        data: {
          issues: {
            code: "OUT_OF_STOCK_CONFIRMATION_REQUIRED",
            stockChanged: false,
            requiresCostInput: true,
            shortages: [
              {
                key: `med:${MED_ID}`,
                medicineId: MED_ID,
                catalogRefId: null,
                medicineName: "Augmentin 1g",
                requestedBaseQty: 5,
                availableBaseQty: 3,
                shortageBaseQty: 2,
                saleUnit: "pack",
                stripsPerPack: 1,
                unitSellingPriceMinor: 10_000,
                reliableUnitCostMinor: null,
                costSource: null,
                requiresCostInput: true,
              },
            ],
          },
        },
      },
    };

    mockCreateSale.mockResolvedValueOnce(shortage409);

    renderPos("owner", "ar");

    // Search & add Augmentin (available: 3)
    const searchInput = screen.getByPlaceholderText(/امسح الباركود/i);
    fireEvent.change(searchInput, { target: { value: "Augmentin" } });
    const medCard = await screen.findByText("Augmentin 1g");
    fireEvent.click(medCard);

    // Owner increases qty from 1 to 5 (exceeding available 3 -> shortage 2)
    const qtyInput = await screen.findByLabelText("الكمية");
    fireEvent.change(qtyInput, { target: { value: "5" } });
    expect(await screen.findByTestId(`pos-cart-oos-badge-${MED_ID}`)).toBeTruthy();

    // Enter full cash payment (500.00 EGP) and submit
    const paymentInputs = screen.getAllByPlaceholderText("0.00");
    fireEvent.change(paymentInputs[paymentInputs.length - 1], {
      target: { value: "500" },
    });
    const submitBtn = screen.getByRole("button", { name: /إتمام البيع|تحصيل|حفظ/i });
    fireEvent.click(submitBtn);

    // Exact Arabic confirmation prompt & buttons appear
    expect(
      await screen.findByText(
        "الدواء غير موجود في المخزون أو الكمية المتاحة غير كافية. هل تود احتساب هذه العملية بدون رصيد؟",
      ),
    ).toBeTruthy();
    const cancelBtn = screen.getByTestId("oos-confirm-cancel-btn");
    expect(cancelBtn.textContent).toContain("إلغاء");
    const continueBtn = screen.getByTestId("oos-confirm-continue-btn");
    expect(continueBtn.textContent).toContain("متابعة البيع بدون رصيد");

    // Wait for React transition to settle before clicking Cancel
    await waitFor(() => {
      expect((cancelBtn as HTMLButtonElement).disabled).toBe(false);
    });

    // Owner cancels -> modal closes, invoice stays intact in cart
    fireEvent.click(cancelBtn);
    await waitFor(() => {
      expect(screen.queryByTestId("oos-confirm-continue-btn")).toBeNull();
    });
    expect(screen.getByText("Augmentin 1g")).toBeTruthy();
    expect(mockCreateSale).toHaveBeenCalledTimes(1);

    // Submit again & confirm WITH missing unit cost entered
    mockCreateSale.mockReset();
    mockCreateSale.mockResolvedValueOnce(shortage409).mockResolvedValueOnce({
      ok: true,
      data: {
        data: {
          _id: "507f1f77bcf86cd799439077",
          invoiceNumber: "INV-000101",
          status: "completed",
          hasOutOfStockItems: true,
          totalMinor: 50_000,
          subtotalMinor: 50_000,
          discountMinor: 0,
          cashReceivedMinor: 50_000,
          changeReturnedMinor: 0,
          paymentMethod: "cash",
          payments: [{ paymentMethod: "cash", amountMinor: 50_000 }],
          soldAt: new Date().toISOString(),
          items: [
            {
              _id: "507f1f77bcf86cd799439066",
              medicineId: MED_ID,
              medicineName: "Augmentin 1g",
              quantity: 5,
              returnedQuantity: 0,
              soldWithoutStock: true,
              fulfilledFromStockQuantity: 3,
              shortageQuantity: 2,
              unitPriceMinor: 10_000,
              discountMinor: 0,
              lineTotalMinor: 50_000,
            },
          ],
        },
      },
    });

    fireEvent.click(submitBtn);
    const costInput = await screen.findByLabelText(/أدخل تكلفة الشراء للوحدة/i);
    fireEvent.change(costInput, { target: { value: "65" } });
    fireEvent.click(screen.getByTestId("oos-confirm-continue-btn"));

    await waitFor(() => {
      expect(mockCreateSale).toHaveBeenCalledTimes(2);
    });
    const confirmedPayload = mockCreateSale.mock.calls[1][0];
    expect(confirmedPayload.allowOutOfStockSale).toBe(true);
    expect(confirmedPayload.confirmedOutOfStockItems).toEqual([
      {
        medicineId: MED_ID,
        confirmedShortageBaseQty: 2,
        shortageUnitCostMinor: 6_500,
      },
    ]);
    expect((await screen.findAllByText("INV-000101")).length).toBeGreaterThan(0);
  });

  it("allows Owner to add Reference Medicine Catalog item directly to invoice without creating inventory, while blocking Staff", async () => {
    mockSmartSearch.mockResolvedValue({
      ok: true,
      data: {
        data: {
          query: "Cataflam",
          exactInBranch: [],
          outOfStockInBranch: [],
          similarInBranch: [],
          availableInOtherBranches: [],
          referenceOnly: [
            {
              catalogId: CATALOG_ID,
              nameEn: "Cataflam 50mg",
              nameAr: "كتافلام 50 مجم",
              activeIngredient: "Diclofenac",
              referencePriceMinor: 8_000,
              isStripBased: false,
              stripsPerPack: 1,
              matchType: "reference_only",
              inStock: false,
              sellable: false,
            },
          ],
          catalogSearched: true,
        },
      },
    });

    // Staff must NOT see the "Add to Invoice (No Stock)" button
    const staffRender = renderPos("staff", "en");
    const staffSearch = staffRender.getByPlaceholderText(/scan barcode/i);
    fireEvent.change(staffSearch, { target: { value: "Cataflam" } });
    await screen.findByText("Cataflam 50mg");
    expect(
      screen.queryByTestId(`pos-ref-add-invoice-${CATALOG_ID}`),
    ).toBeNull();
    staffRender.unmount();

    // Owner sees button, adds directly to cart WITHOUT calling confirmLinkCatalogMedicineAction
    renderPos("owner", "en");
    const ownerSearch = screen.getByPlaceholderText(/scan barcode/i);
    fireEvent.change(ownerSearch, { target: { value: "Cataflam" } });
    const addBtn = await screen.findByTestId(
      `pos-ref-add-invoice-${CATALOG_ID}`,
    );
    fireEvent.click(addBtn);

    expect(mockConfirmLink).not.toHaveBeenCalled();
    expect(
      await screen.findByTestId(`pos-cart-oos-badge-catalog:${CATALOG_ID}`),
    ).toBeTruthy();
  });
});
