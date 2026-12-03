"use client";

import { useCallback, useRef, useState } from "react";
import {
  FiAlertTriangle,
  FiCamera,
  FiEdit2,
  FiMaximize,
  FiRefreshCw,
} from "react-icons/fi";
import Modal from "@/components/shared/modal/Modal";
import AppButton from "@/components/shared/app-button/AppButton";
import { useT } from "@/i18n/LocaleProvider";
import { scanMedicineBarcodeAction } from "@/services/actions/medicines.action";
import { notify } from "@/services/utils/helpers/alerts";
import type {
  Medicine,
  ParsedBarcodeInfo,
  ScanBarcodeResult,
} from "@/services/types/medicine_interface";
import BarcodeInput from "./BarcodeInput";
import BarcodeResultCard from "./BarcodeResultCard";
import { CameraScannerBody } from "./CameraScannerDialog";
import GS1DataPreview from "./GS1DataPreview";
import { playScanBeep } from "./utils/sound";

export interface BarcodeScannerProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  mode?: "lookup-or-create" | "capture-only";
  branchId?: string;
  initialTab?: "hardware" | "camera";
  onNewBarcode?: (result: ScanBarcodeResult) => void;
  onExistingMedicine?: (
    medicine: Medicine,
    parsed: ParsedBarcodeInfo,
    fullResult: ScanBarcodeResult,
  ) => void;
  onCapture?: (rawBarcode: string) => void;
}

function BarcodeScannerBody({
  mode,
  branchId,
  initialTab = "hardware",
  onClose,
  onNewBarcode,
  onExistingMedicine,
  onCapture,
}: Omit<BarcodeScannerProps, "open" | "title"> & {
  mode: "lookup-or-create" | "capture-only";
}) {
  const { t } = useT();
  const [tab, setTab] = useState<"hardware" | "camera">(initialTab);
  const [manualValue, setManualValue] = useState("");
  const [checking, setChecking] = useState(false);
  const [existingResult, setExistingResult] = useState<ScanBarcodeResult | null>(
    null,
  );
  const busyRef = useRef(false);

  const handleScannedCode = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim();
      if (code.length < 3 || busyRef.current) return;

      busyRef.current = true;
      setChecking(true);
      setManualValue(code);
      playScanBeep("success");

      if (mode === "capture-only") {
        busyRef.current = false;
        setChecking(false);
        onCapture?.(code);
        onClose();
        return;
      }

      try {
        const res = await scanMedicineBarcodeAction(code, branchId);
        if (!res.ok) {
          playScanBeep("error");
          notify.apiError(res.error);
          return;
        }
        const payload = res.data.data;
        if (payload.exists && payload.medicine) {
          setExistingResult(payload);
        } else {
          onNewBarcode?.(payload);
          onClose();
        }
      } finally {
        busyRef.current = false;
        setChecking(false);
      }
    },
    [branchId, mode, onCapture, onClose, onNewBarcode],
  );

  const resetForNextScan = () => {
    setExistingResult(null);
    setManualValue("");
  };

  return (
    <div className="space-y-4">
      {!existingResult && (
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1">
          <button
            type="button"
            onClick={() => setTab("hardware")}
            className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
              tab === "hardware"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <FiMaximize className="size-4" />
            <span>{t("scanner.hardwareTab")}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("camera")}
            className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
              tab === "camera"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <FiCamera className="size-4" />
            <span>{t("scanner.cameraTab")}</span>
          </button>
        </div>
      )}

      {existingResult && existingResult.medicine ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm font-semibold">
            <FiAlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>{t("scanner.alreadyExists")}</span>
          </div>

          <GS1DataPreview parsed={existingResult.parsed} compact />

          <BarcodeResultCard
            medicine={existingResult.medicine}
            packageUnit={existingResult.packageUnit}
            conversionFactor={existingResult.conversionFactor}
            branchStock={existingResult.branchStock}
            fefoPreview={existingResult.fefoBatches?.previewAllocations}
          />

          <div className="flex flex-wrap justify-end gap-2">
            <AppButton
              type="button"
              variant="outline"
              onClick={resetForNextScan}
            >
              <FiRefreshCw className="size-4" />
              {t("scanner.scanAnother")}
            </AppButton>
            {onExistingMedicine && (
              <AppButton
                type="button"
                onClick={() => {
                  onExistingMedicine(
                    existingResult.medicine!,
                    existingResult.parsed,
                    existingResult,
                  );
                  onClose();
                }}
              >
                <FiEdit2 className="size-4" />
                {t("scanner.editExisting")}
              </AppButton>
            )}
          </div>
        </div>
      ) : tab === "hardware" ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
            <div className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-300">
              <span className="inline-block size-2.5 animate-pulse rounded-full bg-emerald-500" />
              <span>{t("scanner.ready")}</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("scanner.hardwareHint")}
            </p>
          </div>

          <BarcodeInput
            autoFocus
            globalWedge
            loading={checking}
            value={manualValue}
            onChange={setManualValue}
            clearOnScan={false}
            enablePartialSearch={mode === "lookup-or-create"}
            partialSearchBranchId={branchId}
            onScan={handleScannedCode}
          />

          <div className="flex justify-end gap-2">
            <AppButton type="button" variant="outline" onClick={onClose}>
              {t("app.cancel")}
            </AppButton>
            <AppButton
              type="button"
              loading={checking}
              disabled={manualValue.trim().length < 3}
              onClick={() => void handleScannedCode(manualValue)}
            >
              <FiMaximize className="size-4" />
              {checking
                ? t("scanner.checking")
                : mode === "capture-only"
                  ? t("scanner.useBtn")
                  : t("scanner.checkBtn")}
            </AppButton>
          </div>
        </div>
      ) : (
        <CameraScannerBody
          startImmediately={false}
          closeOnDetect={false}
          onDetect={handleScannedCode}
        />
      )}
    </div>
  );
}

export default function BarcodeScanner({
  open,
  onClose,
  title,
  mode = "lookup-or-create",
  branchId,
  initialTab = "hardware",
  onNewBarcode,
  onExistingMedicine,
  onCapture,
}: BarcodeScannerProps) {
  const { t } = useT();
  const resolvedTitle =
    title ??
    (mode === "capture-only" ? t("scanner.captureTitle") : t("scanner.title"));

  return (
    <Modal open={open} onClose={onClose} title={resolvedTitle} size="md">
      {open && (
        <BarcodeScannerBody
          mode={mode}
          branchId={branchId}
          initialTab={initialTab}
          onClose={onClose}
          onNewBarcode={onNewBarcode}
          onExistingMedicine={onExistingMedicine}
          onCapture={onCapture}
        />
      )}
    </Modal>
  );
}
