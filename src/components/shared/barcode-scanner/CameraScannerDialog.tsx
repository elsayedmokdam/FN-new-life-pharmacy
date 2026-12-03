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
import Modal from "@/components/shared/modal/Modal";
import AppButton from "@/components/shared/app-button/AppButton";
import { useT } from "@/i18n/LocaleProvider";
import {
  classifyCameraError,
  listAvailableCameras,
  openCameraStream,
  startBarcodeDecodeSession,
  stopMediaStream,
  type CameraErrorReason,
  type DecodeSession,
  type ScannerEngineType,
} from "./utils/cameraEngine";
import { playScanBeep } from "./utils/sound";

type CameraState =
  | "permission_required"
  | "starting"
  | "scanning"
  | "paused"
  | "error";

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

function errorMessageKey(reason: CameraErrorReason | null): string {
  switch (reason) {
    case "permission_denied":
      return "scanner.cameraDenied";
    case "insecure_context":
      return "scanner.cameraInsecureContext";
    case "no_camera":
      return "scanner.cameraNotFound";
    case "camera_busy":
      return "scanner.cameraBusy";
    case "browser_unsupported":
      return "scanner.cameraUnsupported";
    default:
      return "scanner.cameraInitFailed";
  }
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
  const [errorReason, setErrorReason] = useState<CameraErrorReason | null>(null);
  const [engineUsed, setEngineUsed] = useState<ScannerEngineType | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [activeDeviceId, setActiveDeviceId] = useState<string>("");
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [manualFallback, setManualFallback] = useState("");
  const [duplicateNotice, setDuplicateNotice] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const sessionRef = useRef<DecodeSession | null>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const sessionIdRef = useRef(0);
  const pausedRef = useRef(false);
  const lastDetectRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const mountedRef = useRef(true);
  const onDetectRef = useRef(onDetect);

  useEffect(() => {
    onDetectRef.current = onDetect;
  }, [onDetect]);

  const stopCamera = useCallback(() => {
    // Bump session ID so any in-flight getUserMedia() resolves cleanly and releases tracks
    sessionIdRef.current += 1;
    try {
      sessionRef.current?.stop();
    } catch {
      // Ignore cleanup errors
    }
    sessionRef.current = null;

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
      stopMediaStream(video.srcObject as MediaStream);
      video.srcObject = null;
    }
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  const handleDecodedCode = useCallback(
    (raw: string) => {
      if (!mountedRef.current || pausedRef.current) return;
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
    [closeOnDetect, dedupeCooldownMs, onClose, stopCamera],
  );

  const startScanner = useCallback(
    async (preferredDeviceId?: string) => {
      stopCamera();
      if (!mountedRef.current) return;

      const mySessionId = sessionIdRef.current;
      setErrorReason(null);
      setState("starting");
      pausedRef.current = false;

      let stream: MediaStream | null = null;
      try {
        stream = await openCameraStream(preferredDeviceId);

        // If user closed modal or switched cameras while permission prompt was open, release immediately!
        if (!mountedRef.current || sessionIdRef.current !== mySessionId) {
          stopMediaStream(stream);
          return;
        }

        const videoEl = videoRef.current;
        if (!videoEl) {
          stopMediaStream(stream);
          setErrorReason("camera_error");
          setState("error");
          return;
        }

        const decodeSession = await startBarcodeDecodeSession({
          stream,
          videoEl,
          onCode: handleDecodedCode,
          isPaused: () => pausedRef.current,
        });

        if (!mountedRef.current || sessionIdRef.current !== mySessionId) {
          decodeSession.stop();
          return;
        }

        sessionRef.current = decodeSession;
        setEngineUsed(decodeSession.engine);
        setState("scanning");

        const track = stream.getVideoTracks?.()[0] ?? null;
        trackRef.current = track;
        if (track && typeof track.getCapabilities === "function") {
          const caps = track.getCapabilities() as TorchCapabilities;
          setTorchSupported(Boolean(caps?.torch));
        }

        // Enumerate devices AFTER permission is granted so labels & valid deviceIds are available
        const refreshed = await listAvailableCameras();
        if (mountedRef.current && sessionIdRef.current === mySessionId) {
          setDevices(refreshed);
          const trackDeviceId = track?.getSettings?.()?.deviceId;
          if (trackDeviceId) {
            setActiveDeviceId(trackDeviceId);
          } else if (preferredDeviceId) {
            setActiveDeviceId(preferredDeviceId);
          } else if (refreshed.length > 0) {
            const rear = refreshed.find((d) =>
              /back|rear|environment/i.test(d.label),
            );
            setActiveDeviceId(rear?.deviceId ?? refreshed[0].deviceId);
          }
        }
      } catch (err) {
        if (stream) stopMediaStream(stream);
        if (!mountedRef.current || sessionIdRef.current !== mySessionId) return;
        setErrorReason(classifyCameraError(err));
        setState("error");
      }
    },
    [handleDecodedCode, stopCamera],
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

  const showPreview =
    state === "starting" || state === "scanning" || state === "paused";

  return (
    <div className="space-y-4">
      {state === "permission_required" && (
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
      )}

      {state === "error" && (
        <div
          role="alert"
          data-testid="camera-error-box"
          data-camera-error={errorReason ?? "camera_error"}
          className="space-y-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm"
        >
          <div className="flex items-start gap-2.5">
            <FiAlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <p className="text-muted-foreground">
              {t(errorMessageKey(errorReason))}
            </p>
          </div>
          <div className="flex justify-end">
            <AppButton
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void startScanner(activeDeviceId || undefined)}
            >
              <FiRefreshCw className="size-3.5" />
              {t("scanner.retryScan")}
            </AppButton>
          </div>
        </div>
      )}

      {/* Always mounted so videoRef.current is NEVER null when transitioning from permission/error states */}
      <div className={showPreview ? "space-y-2.5" : "hidden"}>
        <div
          data-testid="camera-preview-frame"
          data-scanner-engine={engineUsed ?? ""}
          className="relative aspect-video w-full overflow-hidden rounded-xl border border-border bg-black"
        >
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
            <div className="absolute inset-x-0 bottom-2 flex justify-center">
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
