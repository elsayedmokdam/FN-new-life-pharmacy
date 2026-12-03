"use client";

import { BrowserMultiFormatReader, type IScannerControls } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType } from "@zxing/library";

export type CameraErrorReason =
  | "insecure_context"
  | "browser_unsupported"
  | "permission_denied"
  | "no_camera"
  | "camera_busy"
  | "camera_error";

export type ScannerEngineType = "native" | "zxing";

export const ZXING_DECODE_FORMATS = [
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
  BarcodeFormat.CODE_128,
  BarcodeFormat.CODE_39,
  BarcodeFormat.ITF,
  BarcodeFormat.DATA_MATRIX,
  BarcodeFormat.QR_CODE,
];

export const NATIVE_BARCODE_FORMATS = [
  "ean_13",
  "ean_8",
  "upc_a",
  "upc_e",
  "code_128",
  "code_39",
  "itf",
  "data_matrix",
  "qr_code",
];

interface NativeBarcodeDetection {
  rawValue?: string;
}

interface NativeBarcodeDetectorInstance {
  detect(source: ImageBitmapSource): Promise<NativeBarcodeDetection[]>;
}

interface NativeBarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): NativeBarcodeDetectorInstance;
  getSupportedFormats?: () => Promise<string[]>;
}

function getNativeBarcodeDetectorCtor():
  | NativeBarcodeDetectorConstructor
  | undefined {
  if (typeof window === "undefined") return undefined;
  const ctor = (
    window as unknown as {
      BarcodeDetector?: NativeBarcodeDetectorConstructor;
    }
  ).BarcodeDetector;
  return typeof ctor === "function" ? ctor : undefined;
}

export function isLocalhostOrigin(): boolean {
  if (typeof window === "undefined") return true;
  const host = window.location?.hostname ?? "";
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host.endsWith(".localhost")
  );
}

export function isSecureCameraContext(): boolean {
  if (typeof window === "undefined") return true;
  if (typeof window.isSecureContext === "boolean") {
    return window.isSecureContext || isLocalhostOrigin();
  }
  return true;
}

export function classifyCameraError(err: unknown): CameraErrorReason {
  if (!isSecureCameraContext()) {
    return "insecure_context";
  }
  if (
    typeof navigator === "undefined" ||
    !navigator.mediaDevices?.getUserMedia
  ) {
    return "browser_unsupported";
  }

  const name =
    typeof err === "object" && err !== null && "name" in err
      ? String((err as { name?: unknown }).name ?? "")
      : "";

  if (
    name === "NotAllowedError" ||
    name === "PermissionDeniedError" ||
    name === "SecurityError"
  ) {
    return "permission_denied";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "no_camera";
  }
  if (
    name === "NotReadableError" ||
    name === "TrackStartError" ||
    name === "AbortError"
  ) {
    return "camera_busy";
  }
  return "camera_error";
}

export function stopMediaStream(stream: MediaStream | null | undefined): void {
  if (!stream) return;
  try {
    stream.getTracks().forEach((tr) => {
      try {
        tr.stop();
      } catch {
        // Ignore track cleanup errors
      }
    });
  } catch {
    // Ignore stream cleanup errors
  }
}

function isConstraintError(err: unknown): boolean {
  const name =
    typeof err === "object" && err !== null && "name" in err
      ? String((err as { name?: unknown }).name ?? "")
      : "";
  return (
    name === "OverconstrainedError" ||
    name === "ConstraintNotSatisfiedError" ||
    name === "TypeError"
  );
}

/**
 * Opens a camera `MediaStream` using progressive constraint fallback so webcams
 * and mobile devices that reject strict resolution or exact deviceId constraints
 * still open cleanly instead of failing with OverconstrainedError.
 */
export async function openCameraStream(
  preferredDeviceId?: string,
): Promise<MediaStream> {
  if (!isSecureCameraContext()) {
    const err = new Error("Camera access requires HTTPS or localhost");
    err.name = "InsecureContextError";
    throw err;
  }
  if (
    typeof navigator === "undefined" ||
    !navigator.mediaDevices?.getUserMedia
  ) {
    const err = new Error("Camera API unavailable in this browser");
    err.name = "UnsupportedBrowserError";
    throw err;
  }

  const cleanId = preferredDeviceId?.trim() || "";
  const candidates: MediaStreamConstraints[] = cleanId
    ? [
        {
          video: {
            deviceId: { exact: cleanId },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        },
        { video: { deviceId: { ideal: cleanId } }, audio: false },
        { video: { facingMode: { ideal: "environment" } }, audio: false },
        { video: true, audio: false },
      ]
    : [
        {
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        },
        { video: { facingMode: { ideal: "environment" } }, audio: false },
        { video: true, audio: false },
      ];

  let lastError: unknown = null;
  for (const constraints of candidates) {
    try {
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch (err) {
      lastError = err;
      if (!isConstraintError(err)) {
        throw err;
      }
    }
  }
  throw lastError ?? new Error("Unable to open camera");
}

export async function createNativeBarcodeDetector(): Promise<NativeBarcodeDetectorInstance | null> {
  const Ctor = getNativeBarcodeDetectorCtor();
  if (!Ctor) return null;

  try {
    let formats = NATIVE_BARCODE_FORMATS;
    if (typeof Ctor.getSupportedFormats === "function") {
      const supported = await Ctor.getSupportedFormats();
      const filtered = NATIVE_BARCODE_FORMATS.filter((f) =>
        supported.includes(f),
      );
      // Require core 1D retail formats; otherwise prefer ZXing which supports all formats
      if (!filtered.includes("ean_13") && !filtered.includes("code_128")) {
        return null;
      }
      formats = filtered;
    }
    return new Ctor({ formats });
  } catch {
    return null;
  }
}

export interface DecodeSession {
  engine: ScannerEngineType;
  stop: () => void;
}

/**
 * Starts a barcode decoding session on an already-opened `MediaStream` and `<video>` element.
 * Automatically uses native `BarcodeDetector` when supported and falls back seamlessly
 * to `@zxing/browser` (including runtime fallback if native detection throws).
 */
export async function startBarcodeDecodeSession({
  stream,
  videoEl,
  onCode,
  isPaused,
  scanIntervalMs = 140,
}: {
  stream: MediaStream;
  videoEl: HTMLVideoElement;
  onCode: (rawCode: string) => void;
  isPaused: () => boolean;
  scanIntervalMs?: number;
}): Promise<DecodeSession> {
  let stopped = false;
  let timerId: ReturnType<typeof setTimeout> | null = null;
  let zxingControls: IScannerControls | null = null;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    try {
      zxingControls?.stop();
    } catch {
      // Ignore ZXing stop errors
    }
    zxingControls = null;
    stopMediaStream(stream);
    if (videoEl.srcObject === stream) {
      videoEl.srcObject = null;
    }
  };

  const startZxingFallback = async () => {
    if (stopped) return;
    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, ZXING_DECODE_FORMATS);
    hints.set(DecodeHintType.TRY_HARDER, true);

    const reader = new BrowserMultiFormatReader(hints, {
      delayBetweenScanAttempts: 160,
      delayBetweenScanSuccess: 500,
    });

    const controls = await reader.decodeFromStream(stream, videoEl, (result) => {
      if (stopped || isPaused() || !result) return;
      const raw = result.getText()?.trim();
      if (raw && raw.length >= 3) {
        onCode(raw);
      }
    });

    if (stopped) {
      try {
        controls.stop();
      } catch {
        // Ignore
      }
      return;
    }
    zxingControls = controls;
  };

  const nativeDetector = await createNativeBarcodeDetector();

  if (nativeDetector && !stopped) {
    videoEl.srcObject = stream;
    try {
      await videoEl.play();
    } catch {
      // Autoplay policies may still allow frame capture once ready
    }

    const tick = async () => {
      if (stopped) return;
      if (!isPaused() && videoEl.readyState >= 2) {
        try {
          const hits = await nativeDetector.detect(videoEl);
          if (!stopped && !isPaused() && Array.isArray(hits)) {
            for (const hit of hits) {
              const raw = hit?.rawValue?.trim();
              if (raw && raw.length >= 3) {
                onCode(raw);
                break;
              }
            }
          }
        } catch {
          // Native detector failed at runtime -> seamlessly switch to ZXing on same stream
          if (!stopped) {
            try {
              await startZxingFallback();
            } catch {
              // Ignore fallback error if already torn down
            }
          }
          return;
        }
      }
      if (!stopped) {
        timerId = setTimeout(() => void tick(), scanIntervalMs);
      }
    };

    timerId = setTimeout(() => void tick(), scanIntervalMs);
    return { engine: "native", stop };
  }

  await startZxingFallback();
  return { engine: "zxing", stop };
}

export async function listAvailableCameras(): Promise<MediaDeviceInfo[]> {
  if (
    typeof navigator === "undefined" ||
    !navigator.mediaDevices?.enumerateDevices
  ) {
    return [];
  }
  try {
    const all = await navigator.mediaDevices.enumerateDevices();
    return all.filter((d) => d.kind === "videoinput" && Boolean(d.deviceId));
  } catch {
    return [];
  }
}
