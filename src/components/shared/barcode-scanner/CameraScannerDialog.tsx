"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  FiAlertTriangle,
  FiCamera,
  FiMaximize,
  FiPause,
  FiPlay,
  FiRefreshCw,
  FiZap,
} from "react-icons/fi";
import { BrowserMultiFormatReader, IScannerControls } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType } from "@zxing/library";
import Modal from "@/components/shared/modal/Modal";
import AppButton from "@/components/shared/app-button/AppButton";
import { useT } from "@/i18n/LocaleProvider";
import { playScanBeep } from "./utils/sound";

type CameraState =
  | "permission_required"
  | "starting"
  | "scanning"
  | "paused"
  | "permission_denied"
  | "camera_unavailable";

const DECODE_FORMATS = [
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

interface TorchCapabilities extends MediaTrackCapabilities {
  torch?: boolean;
}

export interface CameraScannerBodyProps {
  onDetect: (code: string) => void | Promise<void>;
  onClose?: () => void;
  /** If true, close camera automatically after first detection (default true). */
  closeOnDetect?: boolean;
  /** Only set true when dialog opened directly from an explicit user click on a Camera button. */
  startImmediately?: boolean;
  /** Suppress duplicate identical camera reads within ms (default 1800ms). */
  dedupeCooldownMs?: number;
}

export function CameraScannerBody({
  onDetect,
  onClose,
  closeOnDetect = true,
  startImmediately = false,
  dedupeCooldownMs = 1800,
}: CameraScannerBodyProps) {
  const { t } = useT();
  const [state, setState] = useState<CameraState>(
    startImmediately ? "starting" : "permission_required",
  );
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [activeDeviceId, setActiveDeviceId] = useState<string>("");
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [manualFallback, setManualFallback] = useState("");
  const [duplicateNotice, setDuplicateNotice] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const pausedRef = useRef(false);
  const lastDetectRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const mountedRef = useRef(true);
  const onDetectRef = useRef(onDetect);

  useEffect(() => {
    onDetectRef.current = onDetect;
  }, [onDetect]);

  const stopCamera = useCallback(() => {
    try {
      controlsRef.current?.stop();
    } catch {
      // Ignore cleanup errors
    }
    controlsRef.current = null;
    if (trackRef.current) {
      try {
        trackRef.current.stop();
      } catch {
        // Ignore
      }
      trackRef.current = null;
    }
    const video = videoRef.current;
    if (video?.srcObject) {
      const stream = video.srcObject as MediaStream;
      stream.getTracks().forEach((tr) => {
        try {
          tr.stop();
        } catch {
          // Ignore
        }
      });
      video.srcObject = null;
    }
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  const startScanner = useCallback(
    async (preferredDeviceId?: string) => {
      stopCamera();
      if (!mountedRef.current) return;

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setState("camera_unavailable");
        return;
      }

      setState("starting");
      pausedRef.current = false;

      try {
        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, DECODE_FORMATS);
        hints.set(DecodeHintType.TRY_HARDER, true);
        const reader = new BrowserMultiFormatReader(hints, {
          delayBetweenScanAttempts: 160,
          delayBetweenScanSuccess: 500,
        });

        let selectedId = preferredDeviceId;
        try {
          const videoDevices = await BrowserMultiFormatReader.listVideoInputDevices();
          if (!mountedRef.current) return;
          setDevices(videoDevices);
          if (!selectedId && videoDevices.length > 0) {
            // Prefer rear/environment camera on mobile/tablet
            const rear = videoDevices.find((d) =>
              /back|rear|environment/i.test(d.label),
            );
            selectedId = rear?.deviceId ?? videoDevices[videoDevices.length - 1].deviceId;
          }
          if (selectedId) setActiveDeviceId(selectedId);
        } catch {
          // Fallback to constraints-based rear camera selection below
        }

        const videoEl = videoRef.current;
        if (!videoEl || !mountedRef.current) return;

        const constraints: MediaStreamConstraints = selectedId
          ? {
              video: {
                deviceId: { exact: selectedId },
                width: { ideal: 1280 },
                height: { ideal: 720 },
              },
              audio: false,
            }
          : {
              video: {
                facingMode: { ideal: "environment" },
                width: { ideal: 1280 },
                height: { ideal: 720 },
              },
              audio: false,
            };

        const controls = await reader.decodeFromConstraints(
          constraints,
          videoEl,
          (result) => {
            if (!mountedRef.current || pausedRef.current || !result) return;
            const raw = result.getText()?.trim();
            if (!raw || raw.length < 3) return;

            const now = Date.now();
            const prev = lastDetectRef.current;
            if (prev.code === raw && now - prev.at < dedupeCooldownMs) {
              setDuplicateNotice(true);
              window.setTimeout(() => {
                if (mountedRef.current) setDuplicateNotice(false);
              }, 900);
              return;
            }
            lastDetectRef.current = { code: raw, at: now };
            playScanBeep("success");

            if (closeOnDetect) {
              stopCamera();
              void onDetectRef.current(raw);
              onClose?.();
            } else {
              void onDetectRef.current(raw);
            }
          },
        );

        if (!mountedRef.current) {
          controls.stop();
          return;
        }

        controlsRef.current = controls;
        setState("scanning");

        // Refresh device labels now that permission was granted + inspect torch capability
        const stream = videoEl.srcObject as MediaStream | null;
        const track = stream?.getVideoTracks?.()[0] ?? null;
        trackRef.current = track;
        if (track && typeof track.getCapabilities === "function") {
          const caps = track.getCapabilities() as TorchCapabilities;
          setTorchSupported(Boolean(caps?.torch));
        }
        try {
          const refreshed = await BrowserMultiFormatReader.listVideoInputDevices();
          if (mountedRef.current && refreshed.length > 0) {
            setDevices(refreshed);
            const trackDeviceId = track?.getSettings?.()?.deviceId;
            if (trackDeviceId) setActiveDeviceId(trackDeviceId);
          }
        } catch {
          // Non-fatal
        }
      } catch (err) {
        if (!mountedRef.current) return;
        const name = (err as { name?: string })?.name ?? "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setState("permission_denied");
        } else {
          setState("camera_unavailable");
        }
      }
    },
    [closeOnDetect, dedupeCooldownMs, onClose, stopCamera],
  );

  useEffect(() => {
    mountedRef.current = true;
    if (startImmediately) {
      const id = window.setTimeout(() => {
        void startScanner();
      }, 0);
      return () => {
        mountedRef.current = false;
        window.clearTimeout(id);
        stopCamera();
      };
    }
    return () => {
      mountedRef.current = false;
      stopCamera();
    };
  }, [startImmediately, startScanner, stopCamera]);

  const toggleTorch = async () => {
    const track = trackRef.current;
    if (!track || !torchSupported) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  const togglePause = () => {
    const nextPaused = !pausedRef.current;
    pausedRef.current = nextPaused;
    setState(nextPaused ? "paused" : "scanning");
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = manualFallback.trim();
    if (code.length < 3) return;
    stopCamera();
    void onDetect(code);
    if (closeOnDetect) onClose?.();
  };

  return (
    <div className="space-y-4">
      {state === "permission_required" ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-10 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-main-color/15 text-main-color">
            <FiCamera className="size-6" />
          </div>
          <p className="max-w-sm text-sm text-muted-foreground">
            {t("scanner.cameraPermissionPrompt")}
          </p>
          <AppButton type="button" onClick={() => void startScanner()}>
            <FiCamera className="size-4" />
            {t("scanner.startCamera")}
          </AppButton>
        </div>
      ) : state === "permission_denied" || state === "camera_unavailable" ? (
        <div className="space-y-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          <div className="flex items-start gap-2.5">
            <FiAlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <p className="text-muted-foreground">
              {state === "permission_denied"
                ? t("scanner.cameraDenied")
                : t("scanner.cameraUnsupported")}
            </p>
          </div>
          <div className="flex justify-end">
            <AppButton
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void startScanner()}
            >
              <FiRefreshCw className="size-3.5" />
              {t("scanner.retryScan")}
            </AppButton>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-border bg-black">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="h-full w-full object-cover"
            />
            {/* Viewfinder reticle */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div
                className={`relative h-40 w-72 max-w-[82%] rounded-xl border-2 shadow-[0_0_0_9999px_rgba(0,0,0,0.42)] ${
                  state === "paused"
                    ? "border-amber-400/80"
                    : "border-emerald-400/85"
                }`}
              >
                {state === "scanning" && (
                  <div className="absolute inset-x-3 top-1/2 h-0.5 -translate-y-1/2 animate-pulse bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                )}
              </div>
            </div>

            {state === "starting" && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-sm font-medium text-white">
                {t("scanner.cameraStarting")}
              </div>
            )}

            {state === "paused" && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-sm font-semibold text-amber-300">
                {t("scanner.paused")}
              </div>
            )}

            {duplicateNotice && (
              <div className="absolute bottom-2 inset-x-0 flex justify-center">
                <span className="rounded-full bg-black/75 px-3 py-1 text-xs text-white">
                  {t("scanner.duplicateSuppressed")}
                </span>
              </div>
            )}
          </div>

          {/* Camera controls: switch camera, torch, pause/resume */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {devices.length > 1 && (
                <select
                  aria-label={t("scanner.switchCamera")}
                  value={activeDeviceId}
                  onChange={(e) => void startScanner(e.target.value)}
                  className="h-9 max-w-[200px] rounded-xl border border-input bg-background px-2.5 text-xs outline-none focus:border-ring"
                >
                  {devices.map((d, idx) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label || `${t("scanner.cameraTab")} #${idx + 1}`}
                    </option>
                  ))}
                </select>
              )}

              {torchSupported && (
                <AppButton
                  type="button"
                  size="sm"
                  variant={torchOn ? "default" : "outline"}
                  onClick={() => void toggleTorch()}
                >
                  <FiZap className="size-3.5" />
                  {torchOn ? t("scanner.torchOn") : t("scanner.torchOff")}
                </AppButton>
              )}
            </div>

            <AppButton
              type="button"
              size="sm"
              variant="outline"
              onClick={togglePause}
              disabled={state === "starting"}
            >
              {state === "paused" ? (
                <>
                  <FiPlay className="size-3.5" />
                  {t("scanner.resume")}
                </>
              ) : (
                <>
                  <FiPause className="size-3.5" />
                  {t("scanner.pause")}
                </>
              )}
            </AppButton>
          </div>

          <p className="text-center text-xs text-muted-foreground">
            {t("scanner.cameraHint")}
          </p>
        </div>
      )}

      {/* Manual input fallback */}
      <form
        onSubmit={handleManualSubmit}
        className="flex items-center gap-2 border-t border-border pt-3"
      >
        <input
          type="text"
          dir="ltr"
          autoComplete="off"
          maxLength={256}
          value={manualFallback}
          onChange={(e) => setManualFallback(e.target.value)}
          placeholder={t("scanner.enterManually")}
          className="h-9 flex-1 rounded-xl border border-input bg-background px-3 font-mono text-xs outline-none focus:border-ring"
        />
        <AppButton
          type="submit"
          size="sm"
          variant="outline"
          disabled={manualFallback.trim().length < 3}
        >
          <FiMaximize className="size-3.5" />
          {t("scanner.useBtn")}
        </AppButton>
      </form>
    </div>
  );
}

export default function CameraScannerDialog({
  open,
  onClose,
  title,
  onDetect,
  closeOnDetect = true,
  startImmediately = true,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  onDetect: (code: string) => void | Promise<void>;
  closeOnDetect?: boolean;
  startImmediately?: boolean;
}) {
  const { t } = useT();
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title ?? t("scanner.cameraTab")}
      size="md"
    >
      {open && (
        <CameraScannerBody
          onDetect={onDetect}
          onClose={onClose}
          closeOnDetect={closeOnDetect}
          startImmediately={startImmediately}
        />
      )}
    </Modal>
  );
}
