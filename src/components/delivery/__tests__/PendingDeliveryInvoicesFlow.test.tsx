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
import PendingDeliveriesPanel from "@/components/sales/PendingDeliveriesPanel";
import type { PublicUser } from "@/services/types/auth_interface";
import type { PendingDeliveriesResponse } from "@/services/types/delivery_interface";

const mockListPending = vi.fn();
const mockListAssignable = vi.fn().mockResolvedValue({ ok: true, data: { data: [] } });
const mockDispatch = vi.fn();
const mockUpdateStatus = vi.fn();
const mockReconcile = vi.fn();
const mockReverse = vi.fn();
const mockFailReturn = vi.fn();
const mockGetSale = vi.fn();

vi.mock("@/services/actions/delivery.action", () => ({
  listPendingDeliveriesAction: (...args: unknown[]) => mockListPending(...args),
  listAssignableDeliveryPersonnelAction: (...args: unknown[]) =>
    mockListAssignable(...args),
  dispatchDeliveryAction: (...args: unknown[]) => mockDispatch(...args),
  updateDeliveryStatusAction: (...args: unknown[]) => mockUpdateStatus(...args),
  reconcileDeliveryCollectionAction: (...args: unknown[]) =>
    mockReconcile(...args),
  reverseDeliveryCollectionAction: (...args: unknown[]) => mockReverse(...args),
  failOrReturnDeliveryAction: (...args: unknown[]) => mockFailReturn(...args),
}));

vi.mock("@/services/actions/sales.action", () => ({
  getSaleAction: (...args: unknown[]) => mockGetSale(...args),
}));

vi.mock("@/services/utils/helpers/alerts", () => ({
  notify: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    apiError: vi.fn(),
  },
}));

const SAMPLE_RESPONSE: PendingDeliveriesResponse = {
  count: 1,
  summary: {
    pendingCount: 1,
    pendingExpectedMinor: 50000,
    pendingTotalMinor: 50000,
    pendingCollectedMinor: 0,
    reconciliationRequiredCount: 0,
  },
  data: [
    {
      _id: "507f1f77bcf86cd799439011",
      invoiceNumber: "INV-000101",
      customerId: "507f1f77bcf86cd799439022",
      customer: {
        name: "Mona Hassan",
        phone: "+201001112233",
      },
      branchId: "branch-1",
      branch: { _id: "branch-1", name: "Maadi Branch" },
      soldAt: "2026-12-04T10:00:00.000Z",
      subtotalMinor: 50000,
      discountMinor: 0,
      totalMinor: 50000,
      paidMinor: 0,
      unpaidMinor: 50000,
      cashReceivedMinor: 0,
      changeReturnedMinor: 0,
      paymentMethod: "unpaid",
      paymentStatus: "unpaid",
      status: "pending_delivery",
      invoiceType: "delivery",
      deliveryStatus: "preparing",
      collectionStatus: "pending_collection",
      deliveryAssignee: {
        fullName: "Kareem Rider",
        phone: "+201009998877",
        type: "external_company",
        companyName: "FastMed Logistics",
      },
      deliveryAddress: "14 Street 9, Maadi",
      deliveryPhone: "+201001112233",
      deliveryCollections: [],
    },
  ],
  meta: {
    page: 1,
    limit: 25,
    total: 1,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  },
};

const makeStore = (role: "owner" | "staff" = "owner") => {
  const profile: PublicUser = {
    _id: `${role}-1`,
    ownerId: "owner-1",
    fullName: role === "owner" ? "Owner User" : "Staff User",
    email: `${role}@test.com`,
    role,
    status: "active",
    permissions: {
      canApplyDiscounts: false,
      canProcessReturns: true,
      maxDiscountBps: 0,
      canApprovePurchases: false,
      canRecordDrawerExpenses: false,
      canPerformStockAdjustments: false,
      canManageDeliveryInvoices: true,
      canReconcileDeliveryCash: true,
    },
  };

  return configureStore({
    reducer: { ui: uiReducer, user: userReducer },
    preloadedState: {
      ui: {
        privacy: false,
        unreadNotifications: 0,
        selectedBranchId: "branch-1",
        currency: "EGP",
      },
      user: {
        profile,
        branches: [
          {
            _id: "branch-1",
            name: "Maadi Branch",
            address: "Maadi",
            phone: "+201000000000",
            status: "active" as const,
          },
        ],
        subscription: null,
        pharmacyProfile: null,
      },
    },
  });
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Pending Delivery Invoices & Courier Reconciliation UI", () => {
  it("renders all required invoice, branch, courier, financial, delivery status, and collection status details", async () => {
    mockListPending.mockResolvedValue({ ok: true, data: { data: SAMPLE_RESPONSE } });
    render(
      <Provider store={makeStore("owner")}>
        <LocaleProvider locale="en" dict={en}>
          <PendingDeliveriesPanel initialData={SAMPLE_RESPONSE} />
        </LocaleProvider>
      </Provider>,
    );

    expect(screen.getByText("INV-000101")).toBeInTheDocument();
    expect(screen.getByText("Mona Hassan")).toBeInTheDocument();
    expect(screen.getByText("Maadi Branch")).toBeInTheDocument();
    expect(screen.getByText("Kareem Rider")).toBeInTheDocument();
    expect(screen.getByText("FastMed Logistics")).toBeInTheDocument();
    expect(screen.getAllByText(en["status.preparing"]).length).toBeGreaterThanOrEqual(2);
    expect(
      screen.getAllByText(en["status.pending_collection"]).length,
    ).toBeGreaterThanOrEqual(2);
  });

  it("dispatches preparing order atomically via dispatchDeliveryAction", async () => {
    mockListPending.mockResolvedValue({ ok: true, data: { data: SAMPLE_RESPONSE } });
    mockDispatch.mockResolvedValueOnce({
      ok: true,
      data: { data: { ...SAMPLE_RESPONSE.data[0], deliveryStatus: "out_for_delivery" } },
    });

    render(
      <Provider store={makeStore("owner")}>
        <LocaleProvider locale="en" dict={en}>
          <PendingDeliveriesPanel initialData={SAMPLE_RESPONSE} />
        </LocaleProvider>
      </Provider>,
    );

    fireEvent.click(
      screen.getByRole("button", { name: en["delivery.dispatchOrder"] }),
    );

    await waitFor(() => {
      expect(mockDispatch).toHaveBeenCalledWith("507f1f77bcf86cd799439011", {});
    });
  });

  it("records a partial Cash collection keeping remaining balance pending with mandatory reason", async () => {
    mockListPending.mockResolvedValue({ ok: true, data: { data: SAMPLE_RESPONSE } });
    mockReconcile.mockResolvedValueOnce({
      ok: true,
      data: {
        data: {
          duplicate: false,
          collection: { _id: "col-1" },
          sale: {
            ...SAMPLE_RESPONSE.data[0],
            paidMinor: 20000,
            unpaidMinor: 30000,
            collectionStatus: "partially_collected",
          },
        },
      },
    });

    render(
      <Provider store={makeStore("owner")}>
        <LocaleProvider locale="en" dict={en}>
          <PendingDeliveriesPanel initialData={SAMPLE_RESPONSE} />
        </LocaleProvider>
      </Provider>,
    );

    fireEvent.click(
      screen.getByRole("button", { name: en["delivery.reconcileCash"] }),
    );

    const amountInput = screen.getByTestId("collect-amount-input");
    fireEvent.change(amountInput, { target: { value: "200.00" } });

    const reasonInput = screen.getByTestId("discrepancy-reason-input");
    fireEvent.change(reasonInput, {
      target: { value: "Customer paid 200 EGP cash, remainder tomorrow" },
    });

    fireEvent.click(screen.getByTestId("confirm-reconciliation-btn"));

    await waitFor(() => {
      expect(mockReconcile).toHaveBeenCalledTimes(1);
      const [saleId, payload] = mockReconcile.mock.calls[0];
      expect(saleId).toBe("507f1f77bcf86cd799439011");
      expect(payload.collectedAmountMinor).toBe(20000);
      expect(payload.paymentMethod).toBe("cash");
      expect(payload.shortfallResolution).toBe("keep_pending");
      expect(payload.discrepancyReason).toContain("Customer paid 200");
      expect(payload.idempotencyKey).toBeTruthy();
    });
  });

  it("requires Owner credentials when Staff enters an over-collection amount", async () => {
    mockListPending.mockResolvedValue({ ok: true, data: { data: SAMPLE_RESPONSE } });

    render(
      <Provider store={makeStore("staff")}>
        <LocaleProvider locale="en" dict={en}>
          <PendingDeliveriesPanel initialData={SAMPLE_RESPONSE} />
        </LocaleProvider>
      </Provider>,
    );

    fireEvent.click(
      screen.getByRole("button", { name: en["delivery.reconcileCash"] }),
    );

    fireEvent.change(screen.getByTestId("collect-amount-input"), {
      target: { value: "550.00" },
    });

    expect(
      screen.getByText(en["delivery.overCollectionOwnerNotice"]),
    ).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(en["delivery.ownerEmail"]),
    ).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(en["delivery.ownerPassword"]),
    ).toBeInTheDocument();
  });

  it("routes failed/refused delivery through quarantined return inspection workflow without auto-restock", async () => {
    mockListPending.mockResolvedValue({ ok: true, data: { data: SAMPLE_RESPONSE } });
    mockGetSale.mockResolvedValueOnce({
      ok: true,
      data: { data: { ...SAMPLE_RESPONSE.data[0], items: [] } },
    });
    mockFailReturn.mockResolvedValueOnce({
      ok: true,
      data: {
        data: {
          sale: { ...SAMPLE_RESPONSE.data[0], deliveryStatus: "failed" },
          salesReturn: { _id: "ret-1", returnNumber: "RET-000001" },
        },
      },
    });

    render(
      <Provider store={makeStore("owner")}>
        <LocaleProvider locale="en" dict={en}>
          <PendingDeliveriesPanel initialData={SAMPLE_RESPONSE} />
        </LocaleProvider>
      </Provider>,
    );

    fireEvent.click(
      screen.getByRole("button", { name: en["delivery.failOrReturnAction"] }),
    );

    expect(
      screen.getByText(en["delivery.failOrReturnQuarantineNotice"]),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByTestId("fail-delivery-reason-input"), {
      target: { value: "Customer refused delivery at doorstep" },
    });

    fireEvent.click(screen.getByTestId("confirm-fail-return-btn"));

    await waitFor(() => {
      expect(mockFailReturn).toHaveBeenCalledTimes(1);
      const [saleId, payload] = mockFailReturn.mock.calls[0];
      expect(saleId).toBe("507f1f77bcf86cd799439011");
      expect(payload.outcome).toBe("failed");
      expect(payload.reason).toBe("Customer refused delivery at doorstep");
    });
  });

  it("revalidates live on mount even when SSR initialData is stale/empty so newly created delivery invoices appear immediately", async () => {
    const staleEmpty: PendingDeliveriesResponse = {
      count: 0,
      summary: {
        pendingCount: 0,
        pendingExpectedMinor: 0,
        pendingTotalMinor: 0,
        pendingCollectedMinor: 0,
        reconciliationRequiredCount: 0,
      },
      data: [],
      meta: {
        page: 1,
        limit: 25,
        total: 0,
        totalPages: 1,
        hasNext: false,
        hasPrev: false,
      },
    };
    mockListPending.mockResolvedValueOnce({
      ok: true,
      data: { data: SAMPLE_RESPONSE },
    });

    render(
      <Provider store={makeStore("owner")}>
        <LocaleProvider locale="en" dict={en}>
          <PendingDeliveriesPanel initialData={staleEmpty} />
        </LocaleProvider>
      </Provider>,
    );

    await waitFor(() => {
      expect(mockListPending).toHaveBeenCalled();
      expect(screen.getByText("INV-000101")).toBeInTheDocument();
    });
  });
});
