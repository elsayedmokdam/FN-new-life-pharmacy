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
const mockDecodeFromStream = vi.fn();

vi.mock("@zxing/browser", () => ({
  BrowserMultiFormatReader: vi.fn().mockImplementation(() => ({
    decodeFromStream: (...args: unknown[]) => mockDecodeFromStream(...args),
  })),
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

describe("CameraScannerDialog (Hybrid BarcodeDetector + ZXing, Permissions & Cleanup)", () => {
  const makeMockStream = () => {
    const trackStop = vi.fn();
    const track = {
      stop: trackStop,
      getCapabilities: () => ({}),
      getSettings: () => ({ deviceId: "cam-rear" }),
    };
    const stream = {
      getTracks: () => [track],
      getVideoTracks: () => [track],
    } as unknown as MediaStream;
    return { stream, trackStop };
  };

  beforeEach(() => {
    vi.clearAllMocks();
    delete (window as unknown as { BarcodeDetector?: unknown }).BarcodeDetector;
    Object.defineProperty(window, "isSecureContext", {
      configurable: true,
      value: true,
    });
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn(),
        enumerateDevices: vi.fn().mockResolvedValue([
          { deviceId: "cam-front", label: "Front Camera", kind: "videoinput" },
          { deviceId: "cam-rear", label: "Back Camera", kind: "videoinput" },
        ]),
      },
    });
  });

  it("uses @zxing/browser fallback when native BarcodeDetector is unavailable and stops tracks on detection", async () => {
    const { stream, trackStop } = makeMockStream();
    const getUserMedia = navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>;
    getUserMedia.mockResolvedValue(stream);

    const onDetect = vi.fn();
    const onClose = vi.fn();
    mockDecodeFromStream.mockImplementation(
      async (
        _stream: unknown,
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
    expect(trackStop).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("uses native BarcodeDetector automatically when supported by the browser", async () => {
    const { stream, trackStop } = makeMockStream();
    const getUserMedia = navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>;
    getUserMedia.mockResolvedValue(stream);

    const nativeDetect = vi.fn().mockResolvedValue([{ rawValue: "6221234567890" }]);
    class MockBarcodeDetector {
      static async getSupportedFormats() {
        return ["ean_13", "code_128", "qr_code"];
      }
      detect = nativeDetect;
    }
    (window as unknown as { BarcodeDetector: unknown }).BarcodeDetector =
      MockBarcodeDetector;

    const origPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(HTMLMediaElement.prototype, "readyState", {
      configurable: true,
      get: () => 4,
    });

    const onDetect = vi.fn();
    const onClose = vi.fn();
    try {
      renderWithLocale(
        <CameraScannerDialog
          open
          onClose={onClose}
          onDetect={onDetect}
          startImmediately
        />,
      );

      await waitFor(() => {
        expect(onDetect).toHaveBeenCalledWith("6221234567890");
      });
      expect(mockDecodeFromStream).not.toHaveBeenCalled();
      expect(trackStop).toHaveBeenCalled();
    } finally {
      HTMLMediaElement.prototype.play = origPlay;
    }
  });

  it("starts camera cleanly from permission_required prompt (always-mounted video) and allows switching multiple cameras", async () => {
    const { stream } = makeMockStream();
    const getUserMedia = navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>;
    getUserMedia.mockResolvedValue(stream);
    mockDecodeFromStream.mockResolvedValue({ stop: mockControlsStop });

    renderWithLocale(
      <CameraScannerDialog
        open
        onClose={vi.fn()}
        onDetect={vi.fn()}
        startImmediately={false}
        closeOnDetect={false}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: en["scanner.startCamera"] }));

    const switcher = await screen.findByLabelText(en["scanner.switchCamera"]);
    expect(switcher).toBeInTheDocument();

    fireEvent.change(switcher, { target: { value: "cam-front" } });
    await waitFor(() => {
      expect(getUserMedia).toHaveBeenCalledTimes(2);
    });
  });

  it("retries with relaxed constraints on OverconstrainedError instead of failing", async () => {
    const { stream } = makeMockStream();
    const getUserMedia = navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>;
    const overErr = Object.assign(new Error("Overconstrained"), {
      name: "OverconstrainedError",
    });
    getUserMedia.mockRejectedValueOnce(overErr).mockResolvedValueOnce(stream);
    mockDecodeFromStream.mockResolvedValue({ stop: mockControlsStop });

    renderWithLocale(
      <CameraScannerDialog open onClose={vi.fn()} onDetect={vi.fn()} startImmediately />,
    );

    await waitFor(() => {
      expect(mockDecodeFromStream).toHaveBeenCalled();
    });
    expect(getUserMedia).toHaveBeenCalledTimes(2);
  });

  it("renders distinct error messages for permission denied, no camera, camera busy, and unsupported browser", async () => {
    const getUserMedia = navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>;

    // Permission denied
    getUserMedia.mockRejectedValueOnce(
      Object.assign(new Error("Denied"), { name: "NotAllowedError" }),
    );
    const { unmount } = renderWithLocale(
      <CameraScannerDialog open onClose={vi.fn()} onDetect={vi.fn()} startImmediately />,
    );
    expect(await screen.findByText(en["scanner.cameraDenied"])).toBeInTheDocument();
    unmount();

    // No camera found
    getUserMedia.mockRejectedValueOnce(
      Object.assign(new Error("Missing"), { name: "NotFoundError" }),
    );
    const r2 = renderWithLocale(
      <CameraScannerDialog open onClose={vi.fn()} onDetect={vi.fn()} startImmediately />,
    );
    expect(await screen.findByText(en["scanner.cameraNotFound"])).toBeInTheDocument();
    r2.unmount();

    // Camera busy
    getUserMedia.mockRejectedValueOnce(
      Object.assign(new Error("Busy"), { name: "NotReadableError" }),
    );
    const r3 = renderWithLocale(
      <CameraScannerDialog open onClose={vi.fn()} onDetect={vi.fn()} startImmediately />,
    );
    expect(await screen.findByText(en["scanner.cameraBusy"])).toBeInTheDocument();
    r3.unmount();

    // Browser lacks mediaDevices (no mention of BarcodeDetector)
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: undefined,
    });
    renderWithLocale(
      <CameraScannerDialog open onClose={vi.fn()} onDetect={vi.fn()} startImmediately />,
    );
    const unsupportedEl = await screen.findByText(en["scanner.cameraUnsupported"]);
    expect(unsupportedEl).toBeInTheDocument();
    expect(unsupportedEl.textContent).not.toMatch(/BarcodeDetector/i);
  });

  it("releases tracks immediately if closed while getUserMedia is still pending", async () => {
    const { stream, trackStop } = makeMockStream();
    let resolveMedia!: (s: MediaStream) => void;
    const getUserMedia = navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>;
    getUserMedia.mockImplementation(
      () =>
        new Promise<MediaStream>((resolve) => {
          resolveMedia = resolve;
        }),
    );

    const { unmount } = renderWithLocale(
      <CameraScannerDialog open onClose={vi.fn()} onDetect={vi.fn()} startImmediately />,
    );

    await waitFor(() => {
      expect(getUserMedia).toHaveBeenCalledTimes(1);
    });

    // User closes dialog BEFORE permission resolves
    unmount();
    resolveMedia(stream);

    await waitFor(() => {
      expect(trackStop).toHaveBeenCalled();
    });
  });

  it("suppresses repeated identical scans within cooldown while allowing consecutive distinct barcodes", async () => {
    const { stream } = makeMockStream();
    const getUserMedia = navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>;
    getUserMedia.mockResolvedValue(stream);

    let emitScan!: (res: { getText: () => string }) => void;
    mockDecodeFromStream.mockImplementation(
      async (
        _s: unknown,
        _v: unknown,
        cb: (res: { getText: () => string }) => void,
      ) => {
        emitScan = cb;
        return { stop: mockControlsStop };
      },
    );

    const onDetect = vi.fn();
    renderWithLocale(
      <CameraScannerDialog
        open
        onClose={vi.fn()}
        onDetect={onDetect}
        startImmediately
        closeOnDetect={false}
      />,
    );

    await waitFor(() => {
      expect(mockDecodeFromStream).toHaveBeenCalled();
    });

    emitScan({ getText: () => "6221111111111" });
    emitScan({ getText: () => "6221111111111" }); // duplicate within cooldown -> suppressed
    emitScan({ getText: () => "6222222222222" }); // distinct consecutive -> accepted!

    expect(onDetect).toHaveBeenCalledTimes(2);
    expect(onDetect).toHaveBeenNthCalledWith(1, "6221111111111");
    expect(onDetect).toHaveBeenNthCalledWith(2, "6222222222222");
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
