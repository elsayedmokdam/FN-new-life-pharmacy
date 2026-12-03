import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import uiReducer from "@/redux/store/slices/uiSlice";
import userReducer from "@/redux/store/slices/userSlice";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { en } from "@/i18n/dictionaries";
import PosImageIdentifyModal from "../PosImageIdentifyModal";

vi.mock("@/lib/image-compress", () => ({
  compressInvoiceFile: vi.fn(async (f: File) => f),
}));

const mockIdentify = vi.fn();
vi.mock("@/services/actions/sales.action", () => ({
  posIdentifyImageAction: (...args: unknown[]) => mockIdentify(...args),
}));

if (typeof URL.createObjectURL !== "function") {
  Object.defineProperty(URL, "createObjectURL", {
    value: () => "blob:mock-preview",
    writable: true,
  });
}

function renderWithProviders(ui: React.ReactElement) {
  const store = configureStore({
    reducer: { ui: uiReducer, user: userReducer },
  });
  return render(
    <Provider store={store}>
      <LocaleProvider locale="en" dict={en}>
        {ui}
      </LocaleProvider>
    </Provider>,
  );
}

describe("PosImageIdentifyModal", () => {
  it("shows ranked candidates, blocks out-of-stock confirmation, and requires explicit cashier click", async () => {
    mockIdentify.mockResolvedValueOnce({
      ok: true,
      data: {
        data: {
          provider: "gemini",
          extracted: {
            englishName: "Panadol Extra",
            arabicName: "بانادول إكسترا",
            activeIngredient: "Paracetamol",
            strength: "500mg",
            dosageForm: "Tablets",
            manufacturer: "GSK",
            barcode: null,
            confidence: 0.92,
            warnings: [],
          },
          candidates: [
            {
              medicineId: "med-in-stock",
              brandName: "Panadol Extra",
              brandNameAr: "بانادول إكسترا",
              concentration: "500mg",
              dosageForm: "Tablets",
              unitOfMeasurement: "box",
              confidence: 0.95,
              sellingPriceMinor: 4500,
              availableQuantity: 12,
              expiredStockQuantity: 0,
              stockStatus: "in_stock",
              fefoPreview: [],
            },
            {
              medicineId: "med-oos",
              brandName: "Panadol Cold & Flu",
              unitOfMeasurement: "box",
              confidence: 0.61,
              sellingPriceMinor: 5000,
              availableQuantity: 0,
              expiredStockQuantity: 0,
              stockStatus: "out_of_stock",
              fefoPreview: [],
            },
          ],
          requiresConfirmation: true,
          warnings: [],
        },
      },
    });

    const onConfirm = vi.fn();
    const onClose = vi.fn();

    renderWithProviders(
      <PosImageIdentifyModal
        open={true}
        onClose={onClose}
        branchId="branch-1"
        onConfirmCandidate={onConfirm}
      />,
    );

    const fileInput = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    expect(fileInput).toBeTruthy();

    const file = new File(["fake-image"], "panadol.jpg", {
      type: "image/jpeg",
    });
    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getAllByText("Panadol Extra").length).toBeGreaterThan(0);
      expect(screen.getByText("Panadol Cold & Flu")).toBeTruthy();
    });

    // Must NOT auto-add without cashier confirmation
    expect(onConfirm).not.toHaveBeenCalled();

    const confirmButtons = screen.getAllByRole("button", {
      name: /Confirm & Add to (?:Invoice|Cart)/i,
    });
    expect(confirmButtons).toHaveLength(2);
    expect((confirmButtons[0] as HTMLButtonElement).disabled).toBe(false);
    expect((confirmButtons[1] as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(confirmButtons[0]);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm.mock.calls[0][0].medicineId).toBe("med-in-stock");
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
