import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { en } from "@/i18n/dictionaries";
import uiReducer from "@/redux/store/slices/uiSlice";
import userReducer from "@/redux/store/slices/userSlice";
import CustomersView from "../CustomersView";

const mockGetCustomers = vi.fn();
const mockCreateCustomer = vi.fn();
const mockUpdateCustomer = vi.fn();

vi.mock("@/services/actions/customers.action", () => ({
  getCustomersAction: (...args: unknown[]) => mockGetCustomers(...args),
  createCustomerAction: (...args: unknown[]) => mockCreateCustomer(...args),
  updateCustomerAction: (...args: unknown[]) => mockUpdateCustomer(...args),
  getCustomerSalesAction: vi.fn(),
  getCustomerLedgerAction: vi.fn(),
  recordCustomerCollectionAction: vi.fn(),
  adjustCustomerBalanceAction: vi.fn(),
}));

vi.mock("@/services/utils/helpers/alerts", () => ({
  notify: {
    success: vi.fn(),
    error: vi.fn(),
    apiError: vi.fn(),
  },
}));

const renderCustomers = () => {
  const store = configureStore({
    reducer: { ui: uiReducer, user: userReducer },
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
          fullName: "Owner Admin",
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

  render(
    <Provider store={store}>
      <LocaleProvider locale="en" dict={en}>
        <CustomersView
          initial={{
            count: 2,
            meta: { page: 1, limit: 25, total: 2, totalPages: 1 },
            data: [
              {
                _id: "507f1f77bcf86cd799439101",
                customerCode: "101",
                phone: "+201001112222",
                normalizedPhone: "201001112222",
                name: "Ahmed Ali",
                customerType: "individual",
                balanceMinor: 0,
                status: "active",
              },
              {
                _id: "507f1f77bcf86cd799439102",
                customerCode: "102",
                phone: "+201003334444",
                normalizedPhone: "201003334444",
                name: "Nile Medical Center",
                customerType: "institution",
                balanceMinor: -15000,
                status: "active",
              },
            ],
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

describe("Customer Classification (Individual vs Institution)", () => {
  it("displays Individual and Institution badges and submits selected Institution type on create", async () => {
    mockCreateCustomer.mockResolvedValueOnce({
      ok: true,
      data: {
        data: {
          _id: "507f1f77bcf86cd799439103",
          customerCode: "103",
          phone: "+201005556666",
          normalizedPhone: "201005556666",
          name: "Al-Amal Clinic",
          customerType: "institution",
          balanceMinor: 0,
          status: "active",
        },
      },
    });
    mockGetCustomers.mockResolvedValueOnce({
      ok: true,
      data: {
        data: {
          count: 0,
          data: [],
          meta: { page: 1, limit: 25, total: 0, totalPages: 1 },
        },
      },
    });

    renderCustomers();

    // Verify both customer types render in table
    expect(screen.getByText("Ahmed Ali")).toBeInTheDocument();
    expect(screen.getByText("Nile Medical Center")).toBeInTheDocument();
    expect(screen.getAllByText("Individual").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Institution").length).toBeGreaterThan(0);

    // Open Add Customer modal, select Institution, enter phone & name, save
    fireEvent.click(
      screen.getByRole("button", {
        name: new RegExp(en["customer.newCustomer"], "i"),
      }),
    );
    const dialog = screen.getByRole("dialog");
    const instBtn = screen.getByRole("button", { name: /^Institution$/i });
    fireEvent.click(instBtn);

    const phoneInput = dialog.querySelector('input[placeholder="+201001234567"]') as HTMLInputElement;
    fireEvent.change(phoneInput, { target: { value: "+201005556666" } });

    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));

    await waitFor(() => {
      expect(mockCreateCustomer).toHaveBeenCalledWith(
        expect.objectContaining({
          phone: "+201005556666",
          customerType: "institution",
        }),
      );
    });
  });

  it("filters customer list by customerType when filter select changes", async () => {
    mockGetCustomers.mockResolvedValueOnce({
      ok: true,
      data: {
        data: {
          count: 1,
          data: [],
          meta: { page: 1, limit: 25, total: 1, totalPages: 1 },
        },
      },
    });

    renderCustomers();

    const selects = screen.getAllByRole("combobox");
    // Second toolbar filter select is Customer Type
    fireEvent.change(selects[1], { target: { value: "institution" } });

    await waitFor(() => {
      expect(mockGetCustomers).toHaveBeenCalledWith(
        expect.objectContaining({
          customerType: "institution",
        }),
      );
    });
  });
});
