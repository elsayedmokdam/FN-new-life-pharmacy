import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { ar, en } from "@/i18n/dictionaries";
import BarcodeInput from "../BarcodeInput";
import CameraScannerDialog from "../CameraScannerDialog";
import GS1DataPreview from "../GS1DataPreview";
import UnknownBarcodeDialog from "../UnknownBarcodeDialog";
import type {
  ParsedBarcodeInfo,
  ScanBarcodeResult,
} from "@/services/types/medicine_interface";

const mockControlsStop = vi.fn();
const mockDecodeFromConstraints = vi.fn();
const mockListVideoInputDevices = vi.fn();

vi.mock("@zxing/browser", () => ({
  BrowserMultiFormatReader: Object.assign(
    vi.fn().mockImplementation(() => ({
      decodeFromConstraints: mockDecodeFromConstraints,
    })),
    {
      listVideoInputDevices: (...args: unknown[]) =>
        mockListVideoInputDevices(...args),
    },
  ),
}));

vi.mock("@/services/actions/medicines.action", () => ({
  addMedicineBarcodeAction: vi.fn(),
  createMedicineAction: vi.fn(),
  lookupMedicinesAction: vi.fn().mockResolvedValue({ ok: true, data: { data: [] } }),
  scanMedicineBarcodeAction: vi.fn(),
}));

vi.mock("@/services/utils/helpers/alerts", () => ({
  notify: {
    success: vi.fn(),
    error: vi.fn(),
    apiError: vi.fn(),
  },
  confirmDialog: vi.fn().mockResolvedValue(true),
}));

const renderWithLocale = (ui: React.ReactElement, locale: "en" | "ar" = "en") =>
  render(
    <LocaleProvider locale={locale} dict={locale === "ar" ? ar : en}>
      {ui}
    </LocaleProvider>,
  );

const sampleParsed: ParsedBarcodeInfo = {
  raw: "(01)04006381333931(17)281231(10)LOT99(21)SN01",
  normalized: "4006381333931",
  barcode: "4006381333931",
  gtin: "04006381333931",
  isValidChecksum: true,
  batchNumber: "LOT99",
  expiryDate: "2028-12-31",
  isExpired: false,
  serialNumber: "SN01",
  format: "gs1_datamatrix",
  isGs1: true,
  warnings: [],
  errors: [],
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("BarcodeInput & hardware scanner wedge", () => {
  it("submits manual barcode on Enter and suppresses accidental form submit", () => {
    const onScan = vi.fn();
    const onFormSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());

    renderWithLocale(
      <form onSubmit={onFormSubmit}>
        <BarcodeInput onScan={onScan} dedupeWindowMs={500} />
      </form>,
    );

    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "4006381333931" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onScan).toHaveBeenCalledTimes(1);
    expect(onScan).toHaveBeenCalledWith("4006381333931");
    expect(onFormSubmit).not.toHaveBeenCalled();

    // Immediate duplicate scan within dedupeWindowMs is suppressed
    fireEvent.change(input, { target: { value: "4006381333931" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onScan).toHaveBeenCalledTimes(1);
  });

  it("captures rapid USB/Bluetooth HID keyboard-wedge burst even when input is not focused", () => {
    const onScan = vi.fn();
    renderWithLocale(<BarcodeInput onScan={onScan} globalWedge />);

    // Simulate rapid scanner keystrokes on document.body (focus lost from input)
    for (const ch of "6221010123456") {
      fireEvent.keyDown(document.body, { key: ch });
    }
    fireEvent.keyDown(document.body, { key: "Enter" });

    expect(onScan).toHaveBeenCalledTimes(1);
    expect(onScan).toHaveBeenCalledWith("6221010123456");
  });

  it("supports Tab terminator from scanners configured with Tab suffix", () => {
    const onScan = vi.fn();
    renderWithLocale(<BarcodeInput onScan={onScan} />);

    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "96385074" } });
    fireEvent.keyDown(input, { key: "Tab" });

    expect(onScan).toHaveBeenCalledWith("96385074");
  });
});

describe("CameraScannerDialog", () => {
  beforeEach(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: vi.fn() },
    });
  });

  it("renders permission denied message gracefully when camera permission is rejected", async () => {
    mockListVideoInputDevices.mockResolvedValue([]);
    const permErr = Object.assign(new Error("Denied"), { name: "NotAllowedError" });
    mockDecodeFromConstraints.mockRejectedValue(permErr);

    renderWithLocale(
      <CameraScannerDialog open onClose={vi.fn()} onDetect={vi.fn()} startImmediately />,
    );

    await waitFor(() => {
      expect(screen.getByText(/Could not access camera/i)).toBeInTheDocument();
    });
  });

  it("renders unavailable message gracefully when mediaDevices is absent", async () => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: undefined,
    });

    renderWithLocale(
      <CameraScannerDialog open onClose={vi.fn()} onDetect={vi.fn()} startImmediately />,
    );

    await waitFor(() => {
      expect(screen.getByText(/does not support live camera/i)).toBeInTheDocument();
    });
  });

  it("detects a barcode via camera and stops tracks on detection/close", async () => {
    const onDetect = vi.fn();
    const onClose = vi.fn();
    mockListVideoInputDevices.mockResolvedValue([
      { deviceId: "cam-rear", label: "Back Camera", kind: "videoinput" },
    ]);
    mockDecodeFromConstraints.mockImplementation(
      async (
        _constraints: unknown,
        _video: unknown,
        callback: (res: { getText: () => string }) => void,
      ) => {
        setTimeout(() => callback({ getText: () => "4006381333931" }), 10);
        return { stop: mockControlsStop };
      },
    );

    renderWithLocale(
      <CameraScannerDialog
        open
        onClose={onClose}
        onDetect={onDetect}
        startImmediately
      />,
    );

    await waitFor(() => {
      expect(onDetect).toHaveBeenCalledWith("4006381333931");
    });
    expect(mockControlsStop).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});

describe("GS1DataPreview & UnknownBarcodeDialog (LTR + RTL)", () => {
  it("displays GS1 metadata and expired warning cleanly", () => {
    renderWithLocale(
      <GS1DataPreview
        parsed={{
          ...sampleParsed,
          expiryDate: "2022-01-01",
          isExpired: true,
          isValidChecksum: false,
        }}
      />,
    );

    expect(screen.getByText("4006381333931")).toBeInTheDocument();
    expect(screen.getByText("LOT99")).toBeInTheDocument();
    expect(screen.getByText("2022-01-01")).toBeInTheDocument();
    expect(screen.getByText("SN01")).toBeInTheDocument();
    expect(screen.getByText(/expiry date is expired/i)).toBeInTheDocument();
    expect(screen.getByText(/check digit is invalid/i)).toBeInTheDocument();
  });

  it("shows 'Barcode not registered.' and offers Create, Link, Retry, and Manual actions (EN & AR)", () => {
    const scanResult: ScanBarcodeResult = {
      exists: false,
      parsed: sampleParsed,
      medicine: null,
      barcodeRecord: null,
      packageUnit: null,
      conversionFactor: 1,
    };

    const { unmount } = renderWithLocale(
      <UnknownBarcodeDialog
        open
        onClose={vi.fn()}
        scanResult={scanResult}
        canManage
        onResolved={vi.fn()}
        onRetryScan={vi.fn()}
        onManualBarcode={vi.fn()}
      />,
      "en",
    );

    expect(screen.getAllByText("Barcode not registered.").length).toBeGreaterThan(0);
    expect(screen.getByText("Create New Medicine")).toBeInTheDocument();
    expect(screen.getByText("Link to Existing Medicine")).toBeInTheDocument();
    expect(screen.getByText("Retry Scanning")).toBeInTheDocument();
    expect(screen.getByText("Enter Manually")).toBeInTheDocument();
    unmount();

    renderWithLocale(
      <UnknownBarcodeDialog
        open
        onClose={vi.fn()}
        scanResult={scanResult}
        canManage
        onResolved={vi.fn()}
        onRetryScan={vi.fn()}
        onManualBarcode={vi.fn()}
      />,
      "ar",
    );
    expect(screen.getAllByText("الباركود غير مسجل.").length).toBeGreaterThan(0);
    expect(screen.getByText("إنشاء دواء جديد")).toBeInTheDocument();
    expect(screen.getByText("ربط بدواء حالي")).toBeInTheDocument();
  });
});
