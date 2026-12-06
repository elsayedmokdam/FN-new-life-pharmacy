import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { en } from "@/i18n/dictionaries";
import MySubscriptionView from "../MySubscriptionView";

vi.mock("@/redux/store/hooks", () => ({
  useAppSelector: () => false,
  useAppDispatch: () => vi.fn(),
}));

vi.mock("@/services/actions/settings.action", () => ({
  getPlatformContactAction: vi.fn(async () => ({
    ok: true,
    data: { data: { showOnSignInPage: true, hasAnyChannel: false, channels: {} } },
  })),
  getPublicSignInContactAction: vi.fn(async () => ({
    ok: true,
    data: { data: { showOnSignInPage: true, hasAnyChannel: false, channels: {} } },
  })),
}));

vi.mock("@/services/actions/upgradeRequest.action", () => ({
  createUpgradeRequestAction: vi.fn(),
  cancelMyUpgradeRequestAction: vi.fn(),
}));

describe("MySubscriptionView — Plan Comparison & Active Upgrade Request Guard", () => {
  const baseData: any = {
    subscription: {
      _id: "sub1",
      effectiveStatus: "active",
      expiresAt: new Date(Date.now() + 5 * 86_400_000).toISOString(),
      planSnapshot: {
        name: "Starter",
        code: "STARTER",
        priceMinor: 50000,
        currency: "EGP",
        durationDays: 30,
        features: {
          ocr: true,
          whatsapp: true,
          multiBranchAnalytics: false,
          aiPrescriptionScanner: false,
          medicineProfitabilityAnalytics: false,
        },
      },
    },
    usage: {
      branchesUsed: 1,
      maxBranches: 2,
      staffUsed: 2,
      maxStaff: 5,
      ocrUsedThisMonth: 10,
      monthlyOcrQuota: 50,
      prescriptionAiUsedThisMonth: 0,
      monthlyPrescriptionAiQuota: 150,
      whatsappUsedThisMonth: 5,
      monthlyWhatsappQuota: 100,
    },
    cashCollections: [],
  };

  const plans: any[] = [
    {
      _id: "p1",
      name: "Starter",
      code: "STARTER",
      priceMinor: 50000,
      currency: "EGP",
      durationDays: 30,
      maxBranches: 2,
      maxStaff: 5,
      monthlyOcrQuota: 50,
      monthlyPrescriptionAiQuota: 150,
      monthlyWhatsappQuota: 100,
      features: { ocr: true, whatsapp: true, multiBranchAnalytics: false },
    },
    {
      _id: "p2",
      name: "Pro AI",
      code: "PRO_AI",
      priceMinor: 120000,
      currency: "EGP",
      durationDays: 30,
      maxBranches: 10,
      maxStaff: 30,
      monthlyOcrQuota: 300,
      monthlyPrescriptionAiQuota: 500,
      monthlyWhatsappQuota: 500,
      features: {
        ocr: true,
        whatsapp: true,
        multiBranchAnalytics: true,
        aiPrescriptionScanner: true,
        medicineProfitabilityAnalytics: true,
      },
    },
  ];

  it("renders plan comparison and enables Ask to Upgrade when no active request exists", () => {
    render(
      <LocaleProvider locale="en" dict={en}>
        <MySubscriptionView data={baseData} availablePlans={plans} />
      </LocaleProvider>,
    );

    expect(screen.getByText("Pro AI")).toBeInTheDocument();
    const upgradeBtn = screen.getByRole("button", { name: /Ask to Upgrade/i });
    expect(upgradeBtn).toBeEnabled();
  });

  it("disables Ask to Upgrade and shows Cancel banner when Owner already has 1 active request", () => {
    const activeReq: any = {
      _id: "req1",
      referenceNumber: "UPG-000001",
      ownerId: "o1",
      ownerSnapshot: { fullName: "Owner", email: "o@e.com", pharmacyName: "Ph", branchCount: 1 },
      requestedPlanId: "p2",
      requestedPlanSnapshot: { name: "Pro AI", code: "PRO_AI", priceMinor: 120000, currency: "EGP", durationDays: 30 },
      preferredContactMethod: "whatsapp",
      status: "pending",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    render(
      <LocaleProvider locale="en" dict={en}>
        <MySubscriptionView
          data={baseData}
          availablePlans={plans}
          initialUpgradeRequests={[activeReq]}
          initialActiveRequest={activeReq}
        />
      </LocaleProvider>,
    );

    expect(screen.getAllByText(/UPG-000001/i).length).toBeGreaterThanOrEqual(1);
    const upgradeBtn = screen.getByRole("button", { name: /Ask to Upgrade/i });
    expect(upgradeBtn).toBeDisabled();
  });
});
