import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { en } from "@/i18n/dictionaries";
import uiReducer from "@/redux/store/slices/uiSlice";
import userReducer from "@/redux/store/slices/userSlice";
import PrescriptionScanModal from "../PrescriptionScanModal";

const mockScan = vi.fn();
const mockReview = vi.fn();
const mockConfirm = vi.fn();
const mockLookup = vi.fn();

vi.mock("@/services/actions/prescriptions.action", () => ({
  scanPrescriptionAction: (...args: unknown[]) => mockScan(...args),
  reviewPrescriptionAction: (...args: unknown[]) => mockReview(...args),
  confirmPrescriptionAction: (...args: unknown[]) => mockConfirm(...args),
}));

vi.mock("@/services/actions/medicines.action", () => ({
  lookupMedicinesAction: (...args: unknown[]) => mockLookup(...args),
}));

vi.mock("@/lib/image-compress", () => ({
  compressInvoiceFile: async (f: File) => f,
}));

vi.mock("@/services/utils/helpers/alerts", () => ({
  notify: {
    success: vi.fn(),
    error: vi.fn(),
    apiError: vi.fn(),
  },
}));

describe("PrescriptionScanModal — AI Extraction, 4 States, Review & Explicit Approval", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    if (!URL.createObjectURL) {
      Object.defineProperty(URL, "createObjectURL", {
        writable: true,
        value: vi.fn(() => "blob:rx-preview"),
      });
    } else {
      vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:rx-preview");
    }
    if (!URL.revokeObjectURL) {
      Object.defineProperty(URL, "revokeObjectURL", {
        writable: true,
        value: vi.fn(),
      });
    }
  });

  it("displays Available, Out of Stock, Not Found, and Needs Review states with mismatch warnings and transfers ONLY explicitly approved items to POS", async () => {
    const mockScanRecord = {
      _id: "507f1f77bcf86cd799439011",
      branchId: "507f1f77bcf86cd799439012",
      fileId: "507f1f77bcf86cd799439013",
      provider: "gemini:gemini-3.8-flash",
      status: "ready_for_review",
      overallConfidence: 0.84,
      warnings: ["Slightly rotated prescription image"],
      extractedHeader: {
        patientName: { value: "Mohamed Hassan", confidence: 0.9 },
        doctorName: { value: "Dr. Karim", confidence: 0.85 },
        prescriptionDate: { value: "2026-12-06", confidence: 0.9 },
        notes: { value: null, confidence: 0 },
      },
      reviewedHeader: {
        patientName: "Mohamed Hassan",
        doctorName: "Dr. Karim",
        prescriptionDate: "2026-12-06",
        notes: null,
      },
      items: [
        {
          lineId: "rx-1",
          aiExtracted: {
            originalText: "Augmentin 1g tab #2",
            recognizedName: "Augmentin",
            activeIngredient: "Amoxicillin",
            strength: "1g",
            dosageForm: "Tablet",
            quantity: 2,
            dosageInstructions: "1 tab every 12 hours",
            frequency: "q12h",
            duration: "7d",
            additionalInstructions: null,
            missingFields: [],
            confidence: 0.93,
          },
          pharmacistEdited: false,
          editedFields: [],
          selectedMedicineId: "med-1",
          approvedQuantity: 2,
          approvedSaleUnit: "pack",
          approvedForInvoice: false,
          matchStatus: "available",
          matchConfidence: 0.95,
          mismatchWarnings: [],
          candidates: [
            {
              medicineId: "med-1",
              brandName: "Augmentin 1g",
              concentration: "1000mg",
              dosageForm: "Tablet",
              isStripBased: false,
              stripsPerPack: 1,
              sellingPriceMinor: 12000,
              availableQuantity: 15,
              score: 0.96,
              matchReasons: ["exact_brand", "strength_match"],
              mismatchWarnings: [],
            },
          ],
        },
        {
          lineId: "rx-2",
          aiExtracted: {
            originalText: "Cataflam 50mg",
            recognizedName: "Cataflam",
            activeIngredient: "Diclofenac",
            strength: "50mg",
            dosageForm: "Tablet",
            quantity: 1,
            dosageInstructions: null,
            frequency: null,
            duration: null,
            additionalInstructions: null,
            missingFields: ["dosageInstructions"],
            confidence: 0.9,
          },
          pharmacistEdited: false,
          editedFields: [],
          selectedMedicineId: "med-2",
          approvedQuantity: 1,
          approvedSaleUnit: "pack",
          approvedForInvoice: false,
          matchStatus: "out_of_stock",
          matchConfidence: 0.9,
          mismatchWarnings: [],
          candidates: [
            {
              medicineId: "med-2",
              brandName: "Cataflam 50mg",
              isStripBased: false,
              stripsPerPack: 1,
              sellingPriceMinor: 4500,
              availableQuantity: 0,
              score: 0.9,
              matchReasons: ["exact_brand"],
              mismatchWarnings: [],
            },
          ],
        },
        {
          lineId: "rx-3",
          aiExtracted: {
            originalText: "Voltaren Ointment",
            recognizedName: "Voltaren",
            activeIngredient: "Diclofenac",
            strength: "1%",
            dosageForm: "Ointment",
            quantity: 1,
            dosageInstructions: null,
            frequency: null,
            duration: null,
            additionalInstructions: null,
            missingFields: ["dosageInstructions"],
            confidence: 0.62,
          },
          pharmacistEdited: false,
          editedFields: [],
          selectedMedicineId: null,
          approvedQuantity: 1,
          approvedSaleUnit: "pack",
          approvedForInvoice: false,
          matchStatus: "needs_review",
          matchConfidence: 0.55,
          mismatchWarnings: ["dosage_form_mismatch", "low_ai_confidence"],
          candidates: [],
        },
        {
          lineId: "rx-4",
          aiExtracted: {
            originalText: "UnknownRareDrug",
            recognizedName: "UnknownRareDrug",
            activeIngredient: null,
            strength: null,
            dosageForm: null,
            quantity: null,
            dosageInstructions: null,
            frequency: null,
            duration: null,
            additionalInstructions: null,
            missingFields: ["strength", "dosageForm", "quantity", "dosageInstructions"],
            confidence: 0.8,
          },
          pharmacistEdited: false,
          editedFields: [],
          selectedMedicineId: null,
          approvedQuantity: 1,
          approvedSaleUnit: "pack",
          approvedForInvoice: false,
          matchStatus: "not_found",
          matchConfidence: 0,
          mismatchWarnings: [],
          candidates: [],
        },
      ],
    };

    mockScan.mockResolvedValue({ ok: true, data: { data: mockScanRecord } });
    mockReview.mockResolvedValue({ ok: true, data: { data: mockScanRecord } });
    mockConfirm.mockResolvedValue({
      ok: true,
      data: {
        data: {
          prescriptionScanId: mockScanRecord._id,
          branchId: mockScanRecord.branchId,
          status: "confirmed_to_pos",
          inventoryDeducted: false,
          invoiceCreated: false,
          posItems: [
            {
              lineId: "rx-1",
              medicineId: "med-1",
              brandName: "Augmentin 1g",
              isStripBased: false,
              stripsPerPack: 1,
              saleUnit: "pack",
              saleQuantity: 2,
              requestedBaseUnits: 2,
              sellingPriceMinor: 12000,
              availableQuantity: 15,
            },
          ],
        },
      },
    });

    const onConfirmToPos = vi.fn();
    const onClose = vi.fn();

    const store = configureStore({
      reducer: { ui: uiReducer, user: userReducer },
    });

    render(
      <Provider store={store}>
        <LocaleProvider locale="en" dict={en}>
          <PrescriptionScanModal
            open
            onClose={onClose}
            branchId="507f1f77bcf86cd799439012"
            onConfirmToPos={onConfirmToPos}
          />
        </LocaleProvider>
      </Provider>,
    );

    const fileInput = screen.getByTestId("prescription-file-input");
    const fakeFile = new File(["fake-jpeg"], "rx.jpg", { type: "image/jpeg" });
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    await waitFor(() => {
      expect(screen.getByTestId("rx-line-rx-1")).toBeInTheDocument();
    });

    // Verify all 4 statuses + mismatch warning are rendered
    expect(screen.getByTestId("rx-status-rx-1")).toHaveTextContent("Available");
    expect(screen.getByTestId("rx-status-rx-2")).toHaveTextContent("Out of Stock");
    expect(screen.getByTestId("rx-status-rx-3")).toHaveTextContent("Needs Review");
    expect(screen.getByTestId("rx-status-rx-4")).toHaveTextContent("Not Found");
    expect(screen.getByTestId("rx-mismatch-rx-3")).toBeInTheDocument();

    // Non-available items MUST have disabled approval checkboxes
    expect(screen.getByTestId("rx-approve-rx-2")).toBeDisabled();
    expect(screen.getByTestId("rx-approve-rx-3")).toBeDisabled();
    expect(screen.getByTestId("rx-approve-rx-4")).toBeDisabled();

    // Confirm button starts disabled because pharmacist has NOT approved any item yet!
    const confirmBtn = screen.getByTestId("prescription-confirm-btn");
    expect(confirmBtn).toBeDisabled();

    // Pharmacist explicitly approves rx-1 (Available)
    fireEvent.click(screen.getByTestId("rx-approve-rx-1"));
    expect(confirmBtn).not.toBeDisabled();

    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(mockConfirm).toHaveBeenCalledTimes(1);
      expect(onConfirmToPos).toHaveBeenCalledTimes(1);
    });

    const transferred = onConfirmToPos.mock.calls[0][0];
    expect(transferred.inventoryDeducted).toBe(false);
    expect(transferred.invoiceCreated).toBe(false);
    expect(transferred.posItems).toHaveLength(1);
    expect(transferred.posItems[0].medicineId).toBe("med-1");
  });
});
