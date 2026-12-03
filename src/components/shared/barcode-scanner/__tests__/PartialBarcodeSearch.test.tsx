import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { en } from "@/i18n/dictionaries";
import BarcodeInput from "../BarcodeInput";

const mockSearchBarcodes = vi.fn();

vi.mock("@/services/actions/medicines.action", () => ({
  searchBarcodesAction: (...args: unknown[]) => mockSearchBarcodes(...args),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Partial Barcode Prefix Search in BarcodeInput", () => {
  it("shows multiple matching candidates for a 6-digit prefix without auto-selecting and lets user pick", async () => {
    mockSearchBarcodes.mockResolvedValueOnce({
      ok: true,
      data: {
        data: {
          query: "622300",
          normalizedPrefix: "622300",
          minLength: 3,
          exactCount: 0,
          prefixCount: 2,
          results: [
            {
              source: "pharmacy",
              matchType: "prefix",
              medicineId: "507f1f77bcf86cd799439201",
              catalogRefId: null,
              brandName: "Medicine A",
              brandNameAr: "دواء أ",
              manufacturer: "Pharco",
              dosageForm: "Cream",
              concentration: "2%",
              isStripBased: false,
              stripsPerPack: 1,
              matchedBarcode: "6223001234567",
              matchedBarcodes: ["6223001234567"],
              sellingPriceMinor: 4500,
              stripSellingPriceMinor: 4500,
              availableQuantity: 8,
            },
            {
              source: "pharmacy",
              matchType: "prefix",
              medicineId: "507f1f77bcf86cd799439202",
              catalogRefId: null,
              brandName: "Medicine B",
              brandNameAr: "دواء ب",
              manufacturer: "GSK",
              dosageForm: "Suppository",
              concentration: "100mg",
              isStripBased: false,
              stripsPerPack: 1,
              matchedBarcode: "6223009876543",
              matchedBarcodes: ["6223009876543"],
              sellingPriceMinor: 6000,
              stripSellingPriceMinor: 6000,
              availableQuantity: 5,
            },
          ],
        },
      },
    });

    const onScan = vi.fn();
    const onSelect = vi.fn();

    render(
      <LocaleProvider locale="en" dict={en}>
        <BarcodeInput
          enablePartialSearch
          partialSearchBranchId="507f1f77bcf86cd799439011"
          onScan={onScan}
          onSelectPartialMatch={onSelect}
        />
      </LocaleProvider>,
    );

    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "622300" } });

    await waitFor(() => {
      expect(mockSearchBarcodes).toHaveBeenCalledWith(
        expect.objectContaining({
          q: "622300",
          branchId: "507f1f77bcf86cd799439011",
        }),
      );
      expect(screen.getByText("Medicine A")).toBeInTheDocument();
      expect(screen.getByText("Medicine B")).toBeInTheDocument();
    });

    // Neither onScan nor onSelect was called automatically!
    expect(onScan).not.toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();

    // User clicks Medicine B explicitly
    fireEvent.click(screen.getByText("Medicine B"));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({
        brandName: "Medicine B",
        matchedBarcode: "6223009876543",
      }),
    );
  });

  it("supports clear button and preserves Enter-key direct scan for complete barcode", async () => {
    const onScan = vi.fn();

    render(
      <LocaleProvider locale="en" dict={en}>
        <BarcodeInput enablePartialSearch onScan={onScan} />
      </LocaleProvider>,
    );

    const input = screen.getByRole("textbox") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "6223" } });
    expect(input.value).toBe("6223");

    // Click Clear button
    fireEvent.click(screen.getByRole("button", { name: /clear input/i }));
    expect(input.value).toBe("");

    // Complete scanner code + immediate Enter submits onScan directly without waiting for debounce
    fireEvent.change(input, { target: { value: "6223001234567" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onScan).toHaveBeenCalledWith("6223001234567");
  });
});
