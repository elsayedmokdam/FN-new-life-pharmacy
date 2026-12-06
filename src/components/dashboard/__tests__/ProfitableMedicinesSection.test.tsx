import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { en } from "@/i18n/dictionaries";
import userReducer from "@/redux/store/slices/userSlice";
import uiReducer from "@/redux/store/slices/uiSlice";
import ProfitableMedicinesSection from "../ProfitableMedicinesSection";
import { queryCache } from "@/lib/queryCache";

const mockGetProfitability = vi.fn();

vi.mock("@/services/actions/dashboard.action", () => ({
  getMedicineProfitabilityAction: (...args: unknown[]) =>
    mockGetProfitability(...args),
}));

vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light" }),
}));

function makeStore(enabled: boolean) {
  return configureStore({
    reducer: { user: userReducer, ui: uiReducer },
    preloadedState: {
      user: {
        profile: {
          _id: "owner1",
          fullName: "Dr. Owner",
          email: "owner@test.com",
          role: "owner" as const,
          status: "active" as const,
        },
        branches: [],
        subscription: {
          status: "active" as const,
          planName: enabled ? "Pro" : "Starter",
          expiresAt: "2027-01-01T00:00:00Z",
          features: {
            ocr: true,
            whatsapp: true,
            multiBranchAnalytics: true,
            aiPrescriptionScanner: false,
            medicineProfitabilityAnalytics: enabled,
          },
        },
        pharmacyProfile: null,
      },
    },
  });
}

describe("ProfitableMedicinesSection — Entitlement Gate & Dashboard Analytics", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queryCache.clearAll();
  });

  it("renders FeatureUpgradeNotice without calling API when medicineProfitabilityAnalytics is not in plan", () => {
    render(
      <Provider store={makeStore(false)}>
        <LocaleProvider locale="en" dict={en}>
          <ProfitableMedicinesSection periodVal={{ period: "this_month" }} />
        </LocaleProvider>
      </Provider>,
    );

    expect(screen.getByTestId("feature-upgrade-notice")).toBeInTheDocument();
    expect(mockGetProfitability).not.toHaveBeenCalled();
  });

  it("renders Top Profitable Medicines, Rank Distribution, Best Margin & Insights when entitled", async () => {
    mockGetProfitability.mockResolvedValue({
      ok: true,
      data: {
        data: {
          period: { period: "this_month", from: "2026-12-01", to: "2026-12-31", currency: "EGP", timezone: "Africa/Cairo" },
          summary: {
            totalNetRevenueMinor: 150000,
            totalNetCogsMinor: 90000,
            totalGrossProfitMinor: 60000,
            overallGrossMarginPct: 40,
            totalNetUnitsSold: 25,
            medicinesAnalyzed: 2,
          },
          topProfitable: [
            {
              medicineId: "m1",
              brandName: "Augmentin 1g",
              netUnitsSold: 15,
              netRevenueMinor: 100000,
              netCogsMinor: 55000,
              grossProfitMinor: 45000,
              profitMarginPct: 45,
              avgSellingPriceMinor: 6667,
              currentAvailableStock: 12,
              purchaseDiscountPct: 45,
              purchaseDiscountPctBps: 4500,
              medicineRank: "diamond",
              salesTrendPct: 12,
              profitChangePct: 15,
              previousGrossProfitMinor: 39000,
            },
          ],
          bestMargin: {
            minVolumeThreshold: 5,
            items: [
              {
                medicineId: "m1",
                brandName: "Augmentin 1g",
                netUnitsSold: 15,
                netRevenueMinor: 100000,
                netCogsMinor: 55000,
                grossProfitMinor: 45000,
                profitMarginPct: 45,
                avgSellingPriceMinor: 6667,
                currentAvailableStock: 12,
                purchaseDiscountPct: 45,
                purchaseDiscountPctBps: 4500,
                medicineRank: "diamond",
                salesTrendPct: 12,
                profitChangePct: 15,
                previousGrossProfitMinor: 39000,
              },
            ],
          },
          rankDistribution: {
            totalRankedSkus: 4,
            unrankedSkus: 0,
            tiers: [
              { rank: "diamond", count: 1, percentage: 25 },
              { rank: "gold", count: 1, percentage: 25 },
              { rank: "silver", count: 1, percentage: 25 },
              { rank: "bronze", count: 1, percentage: 25 },
            ],
          },
          profitTrend: [],
          insights: {
            highProfitHighVolume: [],
            highMarginLowVolume: [],
            highVolumeLowMargin: [],
            diamondSlowMovers: [],
            profitableLowStock: [],
            decliningProfitability: [],
          },
        },
      },
    });

    render(
      <Provider store={makeStore(true)}>
        <LocaleProvider locale="en" dict={en}>
          <ProfitableMedicinesSection periodVal={{ period: "this_month" }} />
        </LocaleProvider>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getAllByText("Augmentin 1g").length).toBeGreaterThan(0);
    });
    expect(screen.getAllByTestId("medicine-rank-diamond").length).toBeGreaterThan(0);
    expect(screen.getByText(/40\.0%/)).toBeInTheDocument();
  });
});
