import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { evaluateClientSubscriptionFeature } from "@/hooks/useSubscriptionFeature";
import PosSmartSearchResults from "../PosSmartSearchResults";
import type { PosSmartSearchPayload } from "@/services/types/sale_interface";

vi.mock("@/i18n/LocaleProvider", () => ({
  useT: () => ({
    t: (key: string) => key,
    locale: "en",
  }),
}));

vi.mock("@/redux/store/hooks", () => ({
  useAppSelector: (selector: (s: any) => any) =>
    selector({ ui: { privacy: false, currency: "EGP" } }),
}));

vi.mock("@/services/actions/catalog.action", () => ({
  confirmLinkCatalogMedicineAction: vi.fn().mockResolvedValue({ ok: true, data: {} }),
}));

vi.mock("@/services/utils/helpers/alerts", () => ({
  notify: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe("Module 2 — Client Subscription Feature Evaluation (inventoryForecasting)", () => {
  it("supports backward-compatible default true and strict explicit false blocking", () => {
    const legacy = evaluateClientSubscriptionFeature({
      subscription: {
        status: "active",
        expiresAt: "2027-01-01T00:00:00Z",
        features: {
          ocr: true,
          whatsapp: true,
          multiBranchAnalytics: true,
        },
      },
      role: "owner",
      feature: "inventoryForecasting",
    });
    expect(legacy.allowed).toBe(true);

    const disabled = evaluateClientSubscriptionFeature({
      subscription: {
        status: "active",
        expiresAt: "2027-01-01T00:00:00Z",
        features: {
          ocr: true,
          whatsapp: true,
          multiBranchAnalytics: true,
          inventoryForecasting: false,
        },
      },
      role: "owner",
      feature: "inventoryForecasting",
    });
    expect(disabled.allowed).toBe(false);
    expect(disabled.reason).toBe("not_in_plan");
  });
});

describe("Module 5 — PosSmartSearchResults UI Safety & Distinctions", () => {
  const sampleData: PosSmartSearchPayload = {
    query: "panadol",
    catalogSearched: true,
    exactInBranch: [],
    outOfStockInBranch: [],
    similarInBranch: [
      {
        _id: "med-similar-1",
        brandName: "Abimol 500mg",
        activeIngredient: "Paracetamol",
        concentration: "500mg",
        dosageForm: "Tablet",
        availableQuantity: 12,
        sellingPriceMinor: 2500,
        matchType: "similar",
        sellable: true,
        similarity: {
          isSimilar: true,
          score: 100,
          sameActiveIngredient: true,
          sameStrength: true,
          sameDosageForm: true,
          matchedIngredients: ["paracetamol"],
        },
      },
    ],
    availableInOtherBranches: [
      {
        medicineId: "med-other-1",
        brandName: "Panadol Advance",
        branchId: "br-2",
        branchName: "Maadi Branch",
        availableQuantity: 8,
        sellingPriceMinor: 4500,
        matchType: "exact_other_branch",
        sellable: false,
      },
    ],
    referenceOnly: [
      {
        catalogId: "cat-1",
        nameEn: "Panadol Extra",
        nameAr: "بانادول إكسترا",
        activeIngredient: "Paracetamol + Caffeine",
        strength: "500mg",
        dosageForm: "Tablet",
        manufacturer: "GSK",
        referencePriceMinor: 5000,
        matchType: "reference_only",
        inStock: false,
        sellable: false,
      },
    ],
  };

  it("allows selecting in-branch similar medicine while preventing reference-only checkout", () => {
    const onSelect = vi.fn();
    render(
      <PosSmartSearchResults
        data={sampleData}
        loading={false}
        includeSimilar={false}
        onToggleIncludeSimilar={vi.fn()}
        onSelectSellable={onSelect}
        canCreateMedicine
      />,
    );

    expect(screen.getByText("Abimol 500mg")).toBeTruthy();
    expect(screen.getByText("Maadi Branch")).toBeTruthy();
    expect(screen.getByText("Panadol Extra")).toBeTruthy();
    expect(screen.getByText("pos.matchReferenceOnly")).toBeTruthy();

    // Clicking reference-only card does NOT call onSelectSellable
    fireEvent.click(screen.getByTestId("pos-reference-only-card"));
    expect(onSelect).not.toHaveBeenCalled();

    // Explicitly clicking similar in-branch medicine selects it for the cart
    fireEvent.click(screen.getByText("Abimol 500mg"));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0]._id).toBe("med-similar-1");
  });
});
