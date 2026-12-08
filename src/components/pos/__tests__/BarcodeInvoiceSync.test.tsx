import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { en } from "@/i18n/dictionaries";
import PosView from "../PosView";

const mockCreateSale = vi.fn();
const mockSmartSearch = vi.fn();
const mockPosScan = vi.fn();

const BRANCH_ID = "507f1f77bcf86cd799439011";
const MED_ID = "507f1f77bcf86cd799439022";

const mockState = {
  ui: { selectedBranchId: BRANCH_ID, currency: "EGP", privacy: false },
  user: {
    profile: {
      _id: "507f1f77bcf86cd799439099",
      fullName: "Dr. Owner",
      email: "owner@pharma.test",
      role: "owner",
      permissions: {},
    },
    branches: [{ _id: BRANCH_ID, name: "Main Branch" }],
    pharmacyProfile: null,
    subscription: null,
    workspaceVisibility: null,
  },
};

vi.mock("@/redux/store/hooks", () => ({
  useAppSelector: (selector: (s: any) => any) => selector(mockState),
  useAppDispatch: () => vi.fn(),
}));

vi.mock("@/services/actions/sales.action", () => ({
  createSaleAction: (...args: unknown[]) => mockCreateSale(...args),
  posScanBarcodeAction: (...args: unknown[]) => mockPosScan(...args),
  posSmartSearchAction: (...args: unknown[]) => mockSmartSearch(...args),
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
  notify: { success: vi.fn(), error: vi.fn(), apiError: vi.fn() },
}));

describe("POS Sales Invoice Manual Barcode Entry & Sync Propagation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
  });

  it("preserves leading zeros on manual barcode entry in POS without firing sync calls on every keystroke, and submits scannedBarcode on invoice save", async () => {
    mockSmartSearch.mockResolvedValue({
      ok: true,
      data: {
        data: {
          query: "Panadol",
          exactInBranch: [
            {
              _id: MED_ID,
              brandName: "Panadol Extra",
              availableQuantity: 5,
              sellingPriceMinor: 5_000,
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

    mockCreateSale.mockResolvedValue({
      ok: true,
      data: {
        data: {
          _id: "507f1f77bcf86cd799439077",
          invoiceNumber: "INV-000202",
          status: "completed",
          totalMinor: 5_000,
          subtotalMinor: 5_000,
          discountMinor: 0,
          cashReceivedMinor: 5_000,
          changeReturnedMinor: 0,
          paymentMethod: "cash",
          payments: [{ paymentMethod: "cash", amountMinor: 5_000 }],
          soldAt: new Date().toISOString(),
          items: [],
        },
      },
    });

    render(
      <LocaleProvider locale="en" dict={en}>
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

    const searchInput = screen.getByPlaceholderText(/scan barcode/i);
    fireEvent.change(searchInput, { target: { value: "Panadol" } });
    fireEvent.click(await screen.findByText("Panadol Extra"));

    // Manually type a leading-zero barcode character-by-character on the invoice line
    const barcodeInput = await screen.findByTestId(`pos-line-barcode-${MED_ID}`);
    fireEvent.change(barcodeInput, { target: { value: "001" } });
    fireEvent.change(barcodeInput, { target: { value: "00123456" } });
    fireEvent.change(barcodeInput, { target: { value: "0012345678905" } });

    // Must NOT trigger scan or createSale calls during typing!
    expect(mockPosScan).not.toHaveBeenCalled();
    expect(mockCreateSale).not.toHaveBeenCalled();

    // Complete sale -> scannedBarcode with preserved leading zeros is submitted cleanly
    const paymentInputs = screen.getAllByPlaceholderText("0.00");
    fireEvent.change(paymentInputs[paymentInputs.length - 1], {
      target: { value: "50" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /complete sale|finalize|checkout/i }),
    );

    await waitFor(() => {
      expect(mockCreateSale).toHaveBeenCalledTimes(1);
    });
    expect(mockCreateSale.mock.calls[0][0].items[0].scannedBarcode).toBe(
      "0012345678905",
    );
  });
});
