import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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

const mockNotifyError = vi.fn();
const mockNotifyApiError = vi.fn();
vi.mock("@/services/utils/helpers/alerts", () => ({
  notify: {
    error: (...args: unknown[]) => mockNotifyError(...args),
    apiError: (...args: unknown[]) => mockNotifyApiError(...args),
    success: vi.fn(),
    info: vi.fn(),
  },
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
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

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

  it("uploads a valid PNG image with FormData fields 'file' and 'branchId'", async () => {
    mockIdentify.mockResolvedValueOnce({
      ok: true,
      data: {
        data: {
          provider: "gemini",
          extracted: {
            englishName: "Augmentin",
            arabicName: null,
            activeIngredient: "Amoxicillin",
            strength: "1g",
            dosageForm: "Tablet",
            manufacturer: "GSK",
            barcode: null,
            confidence: 0.88,
            warnings: [],
          },
          candidates: [],
          requiresConfirmation: true,
          warnings: [],
        },
      },
    });

    renderWithProviders(
      <PosImageIdentifyModal
        open={true}
        onClose={vi.fn()}
        branchId="branch-99"
        onConfirmCandidate={vi.fn()}
      />,
    );

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const png = new File(["png-bytes"], "augmentin.png", { type: "image/png" });
    fireEvent.change(fileInput, { target: { files: [png] } });

    await waitFor(() => {
      expect(mockIdentify).toHaveBeenCalledTimes(1);
      expect(screen.getByText("Augmentin")).toBeTruthy();
    });

    const fd = mockIdentify.mock.calls[0][0] as FormData;
    expect(fd).toBeInstanceOf(FormData);
    expect(fd.get("branchId")).toBe("branch-99");
    expect(fd.get("file")).toBeInstanceOf(File);
    expect((fd.get("file") as File).type).toBe("image/png");
  });

  it("rejects invalid file type, empty file, and oversized (>8MB) image before calling API", async () => {
    renderWithProviders(
      <PosImageIdentifyModal
        open={true}
        onClose={vi.fn()}
        branchId="branch-1"
        onConfirmCandidate={vi.fn()}
      />,
    );

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;

    // 1. Invalid file type (PDF)
    const pdf = new File(["%PDF-1.7"], "invoice.pdf", { type: "application/pdf" });
    fireEvent.change(fileInput, { target: { files: [pdf] } });
    expect(await screen.findByTestId("pos-image-error")).toHaveTextContent(
      en["pos.aiImageInvalidType"],
    );
    expect(mockIdentify).not.toHaveBeenCalled();

    // 2. Empty 0-byte image
    const emptyImg = new File([], "empty.jpg", { type: "image/jpeg" });
    fireEvent.change(fileInput, { target: { files: [emptyImg] } });
    expect(await screen.findByTestId("pos-image-error")).toHaveTextContent(
      en["pos.aiImageRequired"],
    );
    expect(mockIdentify).not.toHaveBeenCalled();

    // 3. Oversized image (> 8MB)
    const oversized = new File([new Uint8Array(8 * 1024 * 1024 + 10)], "huge.jpg", {
      type: "image/jpeg",
    });
    fireEvent.change(fileInput, { target: { files: [oversized] } });
    expect(await screen.findByTestId("pos-image-error")).toHaveTextContent(
      en["pos.aiImageTooLarge"],
    );
    expect(mockIdentify).not.toHaveBeenCalled();
  });

  it("displays API/network error state and deduplicates concurrent upload triggers", async () => {
    let resolvePending!: (val: unknown) => void;
    mockIdentify.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolvePending = resolve;
        }),
    );

    renderWithProviders(
      <PosImageIdentifyModal
        open={true}
        onClose={vi.fn()}
        branchId="branch-1"
        onConfirmCandidate={vi.fn()}
      />,
    );

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const img1 = new File(["bytes-1"], "med1.jpg", { type: "image/jpeg" });
    const img2 = new File(["bytes-2"], "med2.jpg", { type: "image/jpeg" });

    // Trigger twice rapidly while first upload is in-flight
    fireEvent.change(fileInput, { target: { files: [img1] } });
    fireEvent.change(fileInput, { target: { files: [img2] } });

    await waitFor(() => expect(mockIdentify).toHaveBeenCalledTimes(1));

    // Resolve with API/network error
    resolvePending({
      ok: false,
      error: { status: 503, message: "Vision service temporarily unavailable" },
    });

    expect(await screen.findByTestId("pos-image-error")).toHaveTextContent(
      "Vision service temporarily unavailable",
    );
    expect(mockNotifyApiError).toHaveBeenCalledTimes(1);
  });
});
