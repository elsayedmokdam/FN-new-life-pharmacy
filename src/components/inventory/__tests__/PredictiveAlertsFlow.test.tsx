import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { en } from "@/i18n/dictionaries";
import uiReducer from "@/redux/store/slices/uiSlice";
import userReducer from "@/redux/store/slices/userSlice";
import PredictiveAlertsPanel from "../PredictiveAlertsPanel";

const mockGetForecasts = vi.fn();
const mockGetSummary = vi.fn();
const mockGetDetail = vi.fn();
const mockRecalculate = vi.fn();
const mockUpdateMedSettings = vi.fn();
const mockNotifySuccess = vi.fn();

vi.mock("@/services/actions/inventory.action", () => ({
  getForecastsAction: (...args: unknown[]) => mockGetForecasts(...args),
  getForecastSummaryAction: (...args: unknown[]) => mockGetSummary(...args),
  getMedicineForecastDetailAction: (...args: unknown[]) => mockGetDetail(...args),
  recalculateForecastsAction: (...args: unknown[]) => mockRecalculate(...args),
  updateMedicineForecastSettingsAction: (...args: unknown[]) =>
    mockUpdateMedSettings(...args),
}));

vi.mock("@/services/utils/helpers/alerts", () => ({
  notify: {
    success: (...args: unknown[]) => mockNotifySuccess(...args),
    error: vi.fn(),
    apiError: vi.fn(),
  },
}));

const BRANCH_ID = "507f1f77bcf86cd799439011";
const MED_ID = "507f1f77bcf86cd799439022";

const makeStore = () =>
  configureStore({
    reducer: { ui: uiReducer, user: userReducer },
    preloadedState: {
      ui: {
        privacy: false,
        unreadNotifications: 0,
        selectedBranchId: "",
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

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Smart Inventory Forecasting UI — PredictiveAlertsPanel & MedicineForecastDetailModal", () => {
  it("displays predictive alerts, reorder recommendations, detail trend breakdown, and updates per-medicine forecasting settings", async () => {
    mockGetSummary.mockResolvedValue({
      ok: true,
      data: {
        data: {
          counts: {
            outOfStock: 1,
            critical: 2,
            warning: 3,
            approachingLow: 4,
            normal: 20,
            totalAlerts: 10,
            insufficientData: 2,
            noDemand: 1,
            needsReorder: 5,
          },
          lastCalculatedAt: "2026-06-15T10:00:00Z",
        },
      },
    });

    mockGetForecasts.mockResolvedValue({
      ok: true,
      data: {
        data: {
          count: 1,
          data: [
            {
              _id: "f1",
              branchId: BRANCH_ID,
              branch: { _id: BRANCH_ID, name: "Main Branch" },
              medicineId: MED_ID,
              medicine: {
                _id: MED_ID,
                brandName: "Augmentin 1g",
                brandNameAr: "أوجمنتين 1 جم",
                concentration: "1g",
                isStripBased: true,
                stripsPerPack: 2,
              },
              availableSellableStock: 10,
              availableCompletePacks: 5,
              availableLooseStrips: 0,
              confirmedIncomingStock: 4,
              isStripBased: true,
              stripsPerPack: 2,
              analysisPeriodDays: 90,
              observationAgeDays: 90,
              activeSaleDays: 60,
              rawNetSoldQty: 180,
              adjustedNetSoldQty: 180,
              outliersCappedCount: 0,
              avgDailySales: 2,
              avgMonthlySales: 60,
              forecastedDailyDemand: 2.5,
              predictedDaysRemaining: 4,
              predictedStockoutDate: "2026-06-19T00:00:00Z",
              urgencyRank: 1,
              dataQuality: "sufficient",
              alertLevel: "critical",
              alertsEnabled: true,
              reorderPointUnits: 35,
              safetyStockUnits: 18,
              targetStockUnits: 110,
              suggestedReorderUnits: 96,
              suggestedReorderPacks: 48,
              effectiveLeadTimeDays: 7,
              leadTimeApproximate: true,
              safetyStockDays: 7,
              desiredCoverageDays: 30,
              calculatedAt: "2026-06-15T10:00:00Z",
              stale: false,
            },
          ],
          meta: { page: 1, limit: 25, total: 1, totalPages: 1 },
        },
      },
    });

    mockGetDetail.mockResolvedValue({
      ok: true,
      data: {
        data: {
          branch: { _id: BRANCH_ID, name: "Main Branch" },
          medicine: {
            _id: MED_ID,
            brandName: "Augmentin 1g",
            brandNameAr: "أوجمنتين 1 جم",
            concentration: "1g",
            isStripBased: true,
            stripsPerPack: 2,
          },
          forecast: {
            _id: "f1",
            branchId: BRANCH_ID,
            medicineId: MED_ID,
            availableSellableStock: 10,
            confirmedIncomingStock: 4,
            isStripBased: true,
            stripsPerPack: 2,
            analysisPeriodDays: 90,
            observationAgeDays: 90,
            activeSaleDays: 60,
            rawNetSoldQty: 180,
            adjustedNetSoldQty: 180,
            outliersCappedCount: 1,
            avgDailySales: 2,
            avgMonthlySales: 60,
            forecastedDailyDemand: 2.5,
            bucketRates: {
              recentDaily: 3,
              middleDaily: 2,
              oldestDaily: 2,
              weights: [0.5, 0.3, 0.2],
            },
            predictedDaysRemaining: 4,
            predictedStockoutDate: "2026-06-19T00:00:00Z",
            urgencyRank: 1,
            dataQuality: "sufficient",
            alertLevel: "critical",
            alertsEnabled: true,
            reorderPointUnits: 35,
            safetyStockUnits: 18,
            targetStockUnits: 110,
            suggestedReorderUnits: 96,
            suggestedReorderPacks: 48,
            effectiveLeadTimeDays: 7,
            leadTimeApproximate: true,
            safetyStockDays: 7,
            desiredCoverageDays: 30,
            calculatedAt: "2026-06-15T10:00:00Z",
            stale: false,
          },
          config: {
            effective: {
              analysisPeriodDays: 90,
              approachingLowDays: 30,
              warningDays: 14,
              criticalDays: 6,
              weights: [0.5, 0.3, 0.2],
              effectiveLeadTimeDays: 7,
              leadTimeApproximate: true,
              safetyStockDays: 7,
              desiredCoverageDays: 30,
              alertsEnabled: true,
            },
            medicineOverrides: { alertsEnabled: true },
            tenantDefaults: {
              analysisPeriodDays: 90,
              approachingLowDays: 30,
              warningDays: 14,
              criticalDays: 6,
              defaultLeadTimeDays: null,
              defaultSafetyStockDays: 7,
              defaultReorderCoverageDays: 30,
            },
          },
          weeklyTrend: [
            { weekStart: "2026-06-01", weekEnd: "2026-06-07", rawQty: 18, adjustedQty: 18 },
            { weekStart: "2026-06-08", weekEnd: "2026-06-14", rawQty: 21, adjustedQty: 21 },
          ],
          dailyTrend: [],
          batches: [
            {
              _id: "b1",
              batchNumber: "AUG-01",
              remainingQuantity: 10,
              expiryDate: "2027-06-01T00:00:00Z",
              status: "active",
              isSellable: true,
            },
          ],
        },
      },
    });

    mockUpdateMedSettings.mockResolvedValue({
      ok: true,
      data: { data: { medicineId: MED_ID, forecasting: { leadTimeDays: 5 } } },
    });

    render(
      <Provider store={makeStore()}>
        <LocaleProvider locale="en" dict={en}>
          <PredictiveAlertsPanel isOwner />
        </LocaleProvider>
      </Provider>,
    );

    // Renders forecasted medicine row with estimated days, incoming stock, and approximate reorder
    await waitFor(() => {
      expect(screen.getByText("Augmentin 1g")).toBeInTheDocument();
      expect(screen.getByText(/~4 d/)).toBeInTheDocument();
      expect(screen.getByText(/96 ~/)).toBeInTheDocument();
      expect(screen.getByText(/\+4 Confirmed Incoming/)).toBeInTheDocument();
    });

    // Open details & settings modal
    fireEvent.click(screen.getByRole("button", { name: /details & settings/i }));

    await waitFor(() => {
      expect(mockGetDetail).toHaveBeenCalledWith(BRANCH_ID, MED_ID);
      expect(screen.getByText(/Weekly Net Sales Trend/)).toBeInTheDocument();
      expect(screen.getByText(/Advisory recommendation only/)).toBeInTheDocument();
      expect(screen.getByText(/1 outlier spike\(s\) capped/)).toBeInTheDocument();
      expect(screen.getByText("AUG-01")).toBeInTheDocument();
    });

    // Update medicine-specific lead time & save
    const dialog = screen.getByRole("dialog");
    const numberInputs = dialog.querySelectorAll('input[type="number"]');
    fireEvent.change(numberInputs[1], { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));

    await waitFor(() => {
      expect(mockUpdateMedSettings).toHaveBeenCalledWith(
        MED_ID,
        expect.objectContaining({
          leadTimeDays: 5,
          alertsEnabled: true,
        }),
      );
      expect(mockNotifySuccess).toHaveBeenCalled();
    });
  });
});
