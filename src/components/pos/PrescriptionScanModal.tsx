"use client";

import { useEffect, useRef, useState } from "react";
import {
  FiAlertTriangle,
  FiCamera,
  FiCheckCircle,
  FiFileText,
  FiRotateCw,
  FiSearch,
  FiUpload,
  FiX,
} from "react-icons/fi";
import Modal from "@/components/shared/modal/Modal";
import AppButton from "@/components/shared/app-button/AppButton";
import Money from "@/components/shared/money/Money";
import AIProcessingOverlay from "@/components/shared/ai-processing/AIProcessingOverlay";
import { useT } from "@/i18n/LocaleProvider";
import { useAiProcessing } from "@/hooks/useAiProcessing";
import { useSingleFlight } from "@/hooks/useSingleFlight";
import { compressInvoiceFile } from "@/lib/image-compress";
import { lookupMedicinesAction } from "@/services/actions/medicines.action";
import {
  confirmPrescriptionAction,
  reviewPrescriptionAction,
  scanPrescriptionAction,
} from "@/services/actions/prescriptions.action";
import { notify } from "@/services/utils/helpers/alerts";
import { safeAction } from "@/services/utils/safeAction";
import type { LookupMedicine } from "@/services/types/medicine_interface";
import type {
  ConfirmPrescriptionPayload,
  PrescriptionScanLine,
  PrescriptionScanRecord,
} from "@/services/types/prescription_interface";
import type { SaleUnit } from "@/services/types/enums";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

interface EditableLineState {
  lineId: string;
  selectedMedicineId: string | null;
  editedMedicineName: string;
  editedDosageInstructions: string;
  approvedQuantity: number;
  approvedSaleUnit: SaleUnit;
  approvedForInvoice: boolean;
}

const MATCH_BADGE_CLASS: Record<string, string> = {
  available:
    "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  out_of_stock:
    "border-destructive/30 bg-destructive/10 text-destructive",
  not_found:
    "border-slate-400/40 bg-slate-500/10 text-slate-700 dark:text-slate-300",
  needs_review:
    "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300",
};

export default function PrescriptionScanModal({
  open,
  onClose,
  branchId,
  onConfirmToPos,
}: {
  open: boolean;
  onClose: () => void;
  branchId: string;
  onConfirmToPos: (payload: ConfirmPrescriptionPayload) => void;
}) {
  const { t } = useT();
  const singleFlight = useSingleFlight();
  const ai = useAiProcessing("prescription");
  const lastFileRef = useRef<File | null>(null);

  const [scanning, setScanning] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rotation, setRotation] = useState(0);
  const [scan, setScan] = useState<PrescriptionScanRecord | null>(null);

  // Live camera capture state
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  // Pharmacist editable header & line states (clearly distinct from AI output)
  const [patientName, setPatientName] = useState("");
  const [doctorName, setDoctorName] = useState("");
  const [prescriptionDate, setPrescriptionDate] = useState("");
  const [headerNotes, setHeaderNotes] = useState("");
  const [lineEdits, setLineEdits] = useState<Record<string, EditableLineState>>(
    {},
  );

  // Manual catalog search per line
  const [searchingLineId, setSearchingLineId] = useState<string | null>(null);
  const [manualQuery, setManualQuery] = useState("");
  const [manualResults, setManualResults] = useState<LookupMedicine[]>([]);
  const [manualBusy, setManualBusy] = useState(false);

  const stopCamera = () => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const revokePreview = () => {
    if (previewUrlRef.current && typeof URL.revokeObjectURL === "function") {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopCamera();
      revokePreview();
    };
  }, []);

  const hydrateFromScan = (rec: PrescriptionScanRecord) => {
    setScan(rec);
    setPatientName(
      rec.reviewedHeader?.patientName ?? rec.extractedHeader?.patientName?.value ?? "",
    );
    setDoctorName(
      rec.reviewedHeader?.doctorName ?? rec.extractedHeader?.doctorName?.value ?? "",
    );
    setPrescriptionDate(
      rec.reviewedHeader?.prescriptionDate ??
        rec.extractedHeader?.prescriptionDate?.value ??
        "",
    );
    setHeaderNotes(
      rec.reviewedHeader?.notes ?? rec.extractedHeader?.notes?.value ?? "",
    );
    const nextEdits: Record<string, EditableLineState> = {};
    for (const line of rec.items) {
      nextEdits[line.lineId] = {
        lineId: line.lineId,
        selectedMedicineId: line.selectedMedicineId ?? null,
        editedMedicineName:
          line.editedMedicineName ??
          line.aiExtracted.recognizedName ??
          line.aiExtracted.originalText ??
          "",
        editedDosageInstructions:
          line.editedDosageInstructions ??
          line.aiExtracted.dosageInstructions ??
          "",
        approvedQuantity: Math.max(
          1,
          line.approvedQuantity ?? line.aiExtracted.quantity ?? 1,
        ),
        approvedSaleUnit: line.approvedSaleUnit ?? "pack",
        approvedForInvoice: Boolean(line.approvedForInvoice),
      };
    }
    setLineEdits(nextEdits);
  };

  const resetAll = () => {
    stopCamera();
    revokePreview();
    setPreviewUrl(null);
    setRotation(0);
    setErrorMsg(null);
    setScan(null);
    setLineEdits({});
    setSearchingLineId(null);
    setManualQuery("");
    setManualResults([]);
  };

  const handleClose = () => {
    resetAll();
    onClose();
  };

  const startLiveCamera = async () => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      notify.error(t("prescription.cameraUnsupported"));
      return;
    }
    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      }, 40);
    } catch {
      notify.error(t("prescription.cameraDenied"));
    }
  };

  const captureFromCamera = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    stopCamera();
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `prescription-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        void handleFile(file);
      },
      "image/jpeg",
      0.9,
    );
  };

  const handleFile = async (rawFile: File | null | undefined) => {
    if (!branchId) {
      const msg = t("val.selectBranch");
      setErrorMsg(msg);
      notify.error(msg);
      return;
    }
    if (!rawFile || rawFile.size <= 0) {
      const msg = t("prescription.imageRequired");
      setErrorMsg(msg);
      return;
    }
    if (!ALLOWED_IMAGE_TYPES.has(rawFile.type)) {
      const msg = t("pos.aiImageInvalidType");
      setErrorMsg(msg);
      notify.error(msg);
      return;
    }

    lastFileRef.current = rawFile;

    await singleFlight.run("scan-prescription", async () => {
      const runId = ai.start();
      if (runId === null) return;
      setScanning(true);
      setErrorMsg(null);
      setScan(null);
      setRotation(0);
      try {
        const compressed = await compressInvoiceFile(rawFile);
        if (!ai.isCurrentRun(runId)) return;
        if (compressed.size > MAX_IMAGE_BYTES) {
          const msg = t("pos.aiImageTooLarge");
          setErrorMsg(msg);
          ai.fail(runId, { status: 413, message: msg }, msg);
          notify.error(msg);
          return;
        }

        revokePreview();
        const url = URL.createObjectURL(compressed);
        previewUrlRef.current = url;
        setPreviewUrl(url);

        const fd = new FormData();
        fd.append("file", compressed, compressed.name || "prescription.jpg");
        fd.append("branchId", branchId);
        fd.append(
          "idempotencyKey",
          `rx-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        );

        ai.enterServerPhase(runId);
        const res = await safeAction(() => scanPrescriptionAction(fd));
        if (!ai.isCurrentRun(runId)) return;
        if (!res.ok) {
          const msg = res.error.message || t("app.errorGeneric");
          setErrorMsg(msg);
          ai.fail(
            runId,
            { status: res.error.status, message: msg },
            t("app.errorGeneric"),
          );
          notify.apiError(res.error);
          return;
        }
        ai.complete(runId);
        hydrateFromScan(res.data.data);
      } catch (err) {
        if (ai.isCurrentRun(runId)) {
          const msg =
            err instanceof Error ? err.message : t("app.errorGeneric");
          setErrorMsg(msg);
          ai.fail(runId, { status: 0, message: msg }, t("app.errorGeneric"));
        }
      } finally {
        setScanning(false);
      }
    });
  };

  const updateLineEdit = (
    lineId: string,
    patch: Partial<EditableLineState>,
  ) => {
    setLineEdits((prev) => ({
      ...prev,
      [lineId]: { ...prev[lineId], ...patch },
    }));
  };

  const runManualSearch = async (queryText: string) => {
    setManualQuery(queryText);
    if (queryText.trim().length < 2) {
      setManualResults([]);
      return;
    }
    setManualBusy(true);
    try {
      const res = await lookupMedicinesAction({
        q: queryText.trim(),
        branchId,
        limit: 12,
      });
      if (res.ok) {
        setManualResults(res.data.data ?? []);
      }
    } finally {
      setManualBusy(false);
    }
  };

  const applyManualMedicine = async (lineId: string, med: LookupMedicine) => {
    if (!scan) return;
    const isAvail = (med.availableQuantity ?? 0) > 0;
    updateLineEdit(lineId, {
      selectedMedicineId: med._id,
      editedMedicineName: med.brandName,
      approvedForInvoice: false,
    });
    setSearchingLineId(null);
    setManualQuery("");
    setManualResults([]);

    // Persist pharmacist manual selection & fetch fresh FEFO status from server
    const res = await safeAction(() =>
      reviewPrescriptionAction(scan._id, {
        items: [
          {
            lineId,
            selectedMedicineId: med._id,
            editedMedicineName: med.brandName,
            approvedForInvoice: false,
          },
        ],
      }),
    );
    if (res.ok) {
      hydrateFromScan(res.data.data);
    } else {
      notify.apiError(res.error);
      if (!isAvail) notify.error(t("prescription.statusOutOfStock"));
    }
  };

  const handleSelectCandidate = async (lineId: string, medId: string) => {
    if (!scan) return;
    updateLineEdit(lineId, {
      selectedMedicineId: medId || null,
      approvedForInvoice: false,
    });
    const res = await safeAction(() =>
      reviewPrescriptionAction(scan._id, {
        items: [
          {
            lineId,
            selectedMedicineId: medId || null,
            approvedForInvoice: false,
          },
        ],
      }),
    );
    if (res.ok) {
      hydrateFromScan(res.data.data);
    } else {
      notify.apiError(res.error);
    }
  };

  const approvedLines = (scan?.items ?? []).filter((line) => {
    const ed = lineEdits[line.lineId];
    return Boolean(
      ed?.approvedForInvoice &&
        ed?.selectedMedicineId &&
        line.matchStatus === "available",
    );
  });

  const handleConfirmToPos = async () => {
    if (!scan) return;
    if (!approvedLines.length) {
      notify.error(t("prescription.approveAtLeastOne"));
      return;
    }

    await singleFlight.run("confirm-prescription", async () => {
      setConfirming(true);
      try {
        // 1. Save pharmacist review edits first (preserving AI vs Pharmacist separation)
        const reviewRes = await safeAction(() =>
          reviewPrescriptionAction(scan._id, {
            reviewedHeader: {
              patientName: patientName.trim() || null,
              doctorName: doctorName.trim() || null,
              prescriptionDate: prescriptionDate.trim() || null,
              notes: headerNotes.trim() || null,
            },
            items: scan.items.map((line) => {
              const ed = lineEdits[line.lineId];
              return {
                lineId: line.lineId,
                selectedMedicineId: ed?.selectedMedicineId ?? line.selectedMedicineId,
                editedMedicineName: ed?.editedMedicineName?.trim() || null,
                editedDosageInstructions:
                  ed?.editedDosageInstructions?.trim() || null,
                approvedQuantity: ed?.approvedQuantity ?? 1,
                approvedSaleUnit: ed?.approvedSaleUnit ?? "pack",
                approvedForInvoice: Boolean(
                  ed?.approvedForInvoice && line.matchStatus === "available",
                ),
              };
            }),
          }),
        );
        if (!reviewRes.ok) {
          notify.apiError(reviewRes.error);
          return;
        }

        // 2. Confirm explicitly approved items -> returns POS draft cart payload (NO invoice created!)
        const confirmRes = await safeAction(() =>
          confirmPrescriptionAction(scan._id, {
            items: approvedLines.map((line) => {
              const ed = lineEdits[line.lineId];
              return {
                lineId: line.lineId,
                selectedMedicineId: ed.selectedMedicineId!,
                approvedQuantity: Math.max(1, ed.approvedQuantity || 1),
                approvedSaleUnit: ed.approvedSaleUnit ?? "pack",
                approvedForInvoice: true as const,
              };
            }),
          }),
        );
        if (!confirmRes.ok) {
          notify.apiError(confirmRes.error);
          return;
        }

        notify.success(
          t("prescription.transferredToPos", {
            count: confirmRes.data.data.posItems.length,
          }),
        );
        onConfirmToPos(confirmRes.data.data);
        handleClose();
      } finally {
        setConfirming(false);
      }
    });
  };

  const renderStatusBadge = (line: PrescriptionScanLine) => {
    const labelMap: Record<string, string> = {
      available: t("prescription.statusAvailable"),
      out_of_stock: t("prescription.statusOutOfStock"),
      not_found: t("prescription.statusNotFound"),
      needs_review: t("prescription.statusNeedsReview"),
    };
    return (
      <span
        data-testid={`rx-status-${line.lineId}`}
        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${
          MATCH_BADGE_CLASS[line.matchStatus] ?? MATCH_BADGE_CLASS.needs_review
        }`}
      >
        {labelMap[line.matchStatus] ?? line.matchStatus}
      </span>
    );
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={t("prescription.modalTitle")}
      size="lg"
      preventClose={scanning || ai.state.isActive}
    >
      <div className="space-y-4 text-xs">
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300">
          {t("prescription.safetyNotice")}
        </div>

        {/* Upload / Camera Capture Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-main-color/50 bg-main-color/10 px-4 text-xs font-semibold text-foreground hover:bg-main-color/20">
            <FiUpload className="size-4 text-main-color" />
            <span>
              {scanning
                ? t("prescription.analyzing")
                : previewUrl
                  ? t("prescription.uploadAnother")
                  : t("prescription.uploadImage")}
            </span>
            <input
              data-testid="prescription-file-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              disabled={scanning}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
                e.target.value = "";
              }}
            />
          </label>

          <AppButton
            type="button"
            variant="outline"
            size="sm"
            disabled={scanning}
            onClick={() =>
              cameraActive ? stopCamera() : void startLiveCamera()
            }
          >
            <FiCamera className="size-4 text-main-color" />
            {cameraActive
              ? t("app.cancel")
              : t("prescription.captureCamera")}
          </AppButton>

          {previewUrl && !scanning && (
            <AppButton
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setRotation((r) => (r + 90) % 360)}
            >
              <FiRotateCw className="size-3.5" />
              {t("prescription.rotate")}
            </AppButton>
          )}
        </div>

        {/* Live Camera Viewfinder */}
        {cameraActive && (
          <div className="space-y-2 rounded-xl border border-border bg-black/90 p-3 text-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className="mx-auto max-h-64 rounded-lg"
            />
            <AppButton type="button" onClick={captureFromCamera}>
              <FiCamera className="size-4" />
              {t("prescription.takePhoto")}
            </AppButton>
          </div>
        )}

        {/* Unified Premium AI Processing State */}
        {(ai.state.isActive ||
          ai.state.status === "failed" ||
          ai.state.status === "timed_out") && (
          <div data-testid="prescription-loading">
            <AIProcessingOverlay
              operationType="prescription"
              title={t("ai.rx.title")}
              description={t("ai.rx.description")}
              state={ai.state}
              stages={ai.stages}
              cancellable
              onCancel={() => {
                ai.cancel();
                setScanning(false);
              }}
              onRetry={() => {
                if (lastFileRef.current) void handleFile(lastFileRef.current);
              }}
              onDismiss={() => ai.reset()}
            />
          </div>
        )}

        {/* Validation Error Banner (non-AI local validation errors) */}
        {errorMsg &&
          !scanning &&
          ai.state.status !== "failed" &&
          ai.state.status !== "timed_out" && (
            <div
              role="alert"
              data-testid="prescription-error"
              className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs font-medium text-destructive"
            >
              <FiAlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

        {/* Preview + Review Workspace */}
        {scan && !scanning && (
          <div className="space-y-4">
            {/* Image Preview & Warnings */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {previewUrl && (
                <div className="overflow-hidden rounded-xl border border-border bg-muted/20 p-2 text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="Prescription preview"
                    style={{ transform: `rotate(${rotation}deg)` }}
                    className="mx-auto max-h-48 rounded-lg object-contain transition-transform"
                  />
                </div>
              )}

              {/* Editable Header Metadata */}
              <div
                className={`${previewUrl ? "md:col-span-2" : "md:col-span-3"} space-y-2 rounded-xl border border-border bg-muted/20 p-3`}
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-bold">
                    <FiFileText className="size-3.5 text-main-color" />
                    {t("prescription.headerInfo")}
                  </span>
                  <span className="num rounded bg-background px-2 py-0.5 text-[11px] font-semibold">
                    {t("pos.aiImageConfidence")}:{" "}
                    {Math.round((scan.overallConfidence ?? 0) * 100)}%
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div>
                    <label className="mb-0.5 block text-[10px] text-muted-foreground">
                      {t("prescription.patientName")}
                    </label>
                    <input
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      placeholder={t("prescription.missingField")}
                      className="h-8 w-full rounded-lg border border-input bg-background px-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[10px] text-muted-foreground">
                      {t("prescription.doctorName")}
                    </label>
                    <input
                      value={doctorName}
                      onChange={(e) => setDoctorName(e.target.value)}
                      placeholder={t("prescription.missingField")}
                      className="h-8 w-full rounded-lg border border-input bg-background px-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[10px] text-muted-foreground">
                      {t("prescription.date")}
                    </label>
                    <input
                      value={prescriptionDate}
                      onChange={(e) => setPrescriptionDate(e.target.value)}
                      placeholder={t("prescription.missingField")}
                      className="h-8 w-full rounded-lg border border-input bg-background px-2 text-xs"
                    />
                  </div>
                </div>
                {scan.warnings.length > 0 && (
                  <div className="space-y-1 pt-1">
                    {scan.warnings.map((w, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-1.5 text-[11px] text-amber-700 dark:text-amber-300"
                      >
                        <FiAlertTriangle className="mt-0.5 size-3 shrink-0" />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Extracted & Matched Medicines Review List */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="font-bold">
                  {t("prescription.medicinesFound")} ({scan.items.length})
                </h4>
                <span className="text-[11px] text-muted-foreground">
                  {t("prescription.approvedCount", {
                    count: approvedLines.length,
                  })}
                </span>
              </div>

              {scan.items.length === 0 ? (
                <div className="rounded-xl border border-border p-6 text-center text-muted-foreground">
                  {t("prescription.noMedicinesExtracted")}
                </div>
              ) : (
                <div className="max-h-96 space-y-2.5 overflow-y-auto pe-1">
                  {scan.items.map((line) => {
                    const ed = lineEdits[line.lineId];
                    const selectedCand = line.candidates.find(
                      (c) => c.medicineId === (ed?.selectedMedicineId ?? line.selectedMedicineId),
                    );
                    const isAvail = line.matchStatus === "available";
                    const isLowConf = line.aiExtracted.confidence < 0.75;

                    return (
                      <div
                        key={line.lineId}
                        data-testid={`rx-line-${line.lineId}`}
                        className={`rounded-xl border p-3 space-y-2 ${
                          ed?.approvedForInvoice
                            ? "border-emerald-500/50 bg-emerald-500/5"
                            : "border-border bg-card"
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-start gap-2.5">
                            <input
                              type="checkbox"
                              data-testid={`rx-approve-${line.lineId}`}
                              aria-label={t("prescription.approveItem")}
                              checked={Boolean(ed?.approvedForInvoice)}
                              disabled={!isAvail || !ed?.selectedMedicineId}
                              onChange={(e) =>
                                updateLineEdit(line.lineId, {
                                  approvedForInvoice: e.target.checked,
                                })
                              }
                              className="mt-1 size-4 accent-main-color"
                            />
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-foreground">
                                  {selectedCand?.brandName ||
                                    line.aiExtracted.recognizedName ||
                                    line.aiExtracted.originalText ||
                                    "—"}
                                </span>
                                {renderStatusBadge(line)}
                                {isLowConf && (
                                  <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                                    {t("prescription.lowConfidence")}
                                  </span>
                                )}
                                {line.pharmacistEdited && (
                                  <span className="rounded-full border border-sky-500/40 bg-sky-500/10 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
                                    {t("prescription.pharmacistEdited")}
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 text-[11px] text-muted-foreground">
                                {t("prescription.originalText")}:{" "}
                                <span className="font-mono text-foreground">
                                  {line.aiExtracted.originalText || "—"}
                                </span>
                                {line.aiExtracted.strength
                                  ? ` · ${line.aiExtracted.strength}`
                                  : ""}
                                {line.aiExtracted.dosageForm
                                  ? ` · ${line.aiExtracted.dosageForm}`
                                  : ""}
                              </div>
                              {line.aiExtracted.missingFields.length > 0 && (
                                <div className="mt-0.5 text-[10px] text-muted-foreground">
                                  {t("prescription.missingFieldsLabel")}:{" "}
                                  {line.aiExtracted.missingFields.join(", ")}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="text-end text-[11px]">
                            <div className="num font-semibold">
                              {t("pos.aiImageConfidence")}:{" "}
                              {Math.round(line.aiExtracted.confidence * 100)}%
                            </div>
                            {selectedCand && (
                              <div className="mt-0.5 flex items-center justify-end gap-2">
                                <span className="num text-muted-foreground">
                                  {t("inventory.availableQty")}:{" "}
                                  <strong>{selectedCand.availableQuantity}</strong>
                                </span>
                                <Money minor={selectedCand.sellingPriceMinor} />
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Explicit Mismatch Warnings (Strength / Dosage Form / Multiple Candidates) */}
                        {line.mismatchWarnings.length > 0 && (
                          <div
                            data-testid={`rx-mismatch-${line.lineId}`}
                            className="flex flex-wrap items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300"
                          >
                            <FiAlertTriangle className="size-3.5 shrink-0" />
                            <span>
                              {line.mismatchWarnings
                                .map((w) => t(`prescription.warn.${w}`))
                                .join(" · ")}
                            </span>
                          </div>
                        )}

                        {/* Candidate Picker + Quantity + Manual Search */}
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                          <div className="sm:col-span-6">
                            <label className="mb-0.5 block text-[10px] text-muted-foreground">
                              {t("prescription.matchedMedicine")}
                            </label>
                            <div className="flex gap-1.5">
                              <select
                                aria-label={t("prescription.matchedMedicine")}
                                value={ed?.selectedMedicineId ?? ""}
                                onChange={(e) =>
                                  void handleSelectCandidate(
                                    line.lineId,
                                    e.target.value,
                                  )
                                }
                                className="h-8 flex-1 rounded-lg border border-input bg-background px-2 text-xs"
                              >
                                <option value="">
                                  {t("prescription.selectMedicine")}
                                </option>
                                {line.candidates.map((c) => (
                                  <option key={c.medicineId} value={c.medicineId}>
                                    {c.brandName}
                                    {c.concentration ? ` (${c.concentration})` : ""}
                                    {c.dosageForm ? ` · ${c.dosageForm}` : ""} —{" "}
                                    {c.availableQuantity > 0
                                      ? `${c.availableQuantity}`
                                      : t("prescription.statusOutOfStock")}
                                  </option>
                                ))}
                              </select>
                              <AppButton
                                type="button"
                                size="sm"
                                variant="outline"
                                title={t("prescription.manualSearch")}
                                onClick={() => {
                                  setSearchingLineId(
                                    searchingLineId === line.lineId
                                      ? null
                                      : line.lineId,
                                  );
                                  setManualQuery("");
                                  setManualResults([]);
                                }}
                              >
                                <FiSearch className="size-3.5" />
                              </AppButton>
                            </div>
                          </div>

                          <div className="sm:col-span-2">
                            <label className="mb-0.5 block text-[10px] text-muted-foreground">
                              {t("pos.qty")}
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={ed?.approvedQuantity ?? 1}
                              onChange={(e) =>
                                updateLineEdit(line.lineId, {
                                  approvedQuantity: Math.max(
                                    1,
                                    parseInt(e.target.value, 10) || 1,
                                  ),
                                })
                              }
                              className="num h-8 w-full rounded-lg border border-input bg-background px-2 text-xs"
                            />
                          </div>

                          <div className="sm:col-span-4">
                            <label className="mb-0.5 block text-[10px] text-muted-foreground">
                              {t("prescription.dosageInstructions")}
                            </label>
                            <input
                              type="text"
                              value={ed?.editedDosageInstructions ?? ""}
                              placeholder={t("prescription.missingField")}
                              onChange={(e) =>
                                updateLineEdit(line.lineId, {
                                  editedDosageInstructions: e.target.value,
                                })
                              }
                              className="h-8 w-full rounded-lg border border-input bg-background px-2 text-xs"
                            />
                          </div>
                        </div>

                        {/* Inline Manual Catalog Search */}
                        {searchingLineId === line.lineId && (
                          <div className="rounded-lg border border-main-color/40 bg-muted/20 p-2.5 space-y-2">
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                autoFocus
                                value={manualQuery}
                                onChange={(e) =>
                                  void runManualSearch(e.target.value)
                                }
                                placeholder={t("medicine.searchPlaceholder")}
                                className="h-8 flex-1 rounded-lg border border-input bg-background px-2.5 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => setSearchingLineId(null)}
                                className="rounded p-1 text-muted-foreground hover:text-foreground"
                              >
                                <FiX className="size-4" />
                              </button>
                            </div>
                            {manualBusy && (
                              <div className="text-[11px] text-muted-foreground">
                                {t("app.loading")}
                              </div>
                            )}
                            {manualResults.length > 0 && (
                              <div className="max-h-36 space-y-1 overflow-y-auto">
                                {manualResults.map((m) => (
                                  <button
                                    key={m._id}
                                    type="button"
                                    onClick={() =>
                                      void applyManualMedicine(line.lineId, m)
                                    }
                                    className="flex w-full items-center justify-between rounded-lg border border-border bg-card px-2.5 py-1.5 text-start text-xs hover:bg-muted"
                                  >
                                    <span className="font-semibold">
                                      {m.brandName}
                                      {m.concentration
                                        ? ` · ${m.concentration}`
                                        : ""}
                                    </span>
                                    <span className="num text-[11px] text-muted-foreground">
                                      {t("inventory.availableQty")}:{" "}
                                      {m.availableQuantity ?? 0}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer Confirm Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <p className="text-[11px] text-muted-foreground">
                {t("prescription.noAutoFinalizeNote")}
              </p>
              <div className="flex items-center gap-2">
                <AppButton type="button" variant="outline" onClick={handleClose}>
                  {t("app.cancel")}
                </AppButton>
                <AppButton
                  type="button"
                  data-testid="prescription-confirm-btn"
                  loading={confirming}
                  disabled={approvedLines.length === 0}
                  onClick={() => void handleConfirmToPos()}
                >
                  <FiCheckCircle className="size-4" />
                  {t("prescription.transferToPos", {
                    count: approvedLines.length,
                  })}
                </AppButton>
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
