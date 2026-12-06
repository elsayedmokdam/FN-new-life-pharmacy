"use client";

import { useEffect, useRef, useState } from "react";
import { FiAlertTriangle, FiCamera, FiCheck, FiImage } from "react-icons/fi";
import Modal from "@/components/shared/modal/Modal";
import AppButton from "@/components/shared/app-button/AppButton";
import Money from "@/components/shared/money/Money";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import AIProcessingOverlay from "@/components/shared/ai-processing/AIProcessingOverlay";
import { useT } from "@/i18n/LocaleProvider";
import { useAiProcessing } from "@/hooks/useAiProcessing";
import { useSingleFlight } from "@/hooks/useSingleFlight";
import { compressInvoiceFile } from "@/lib/image-compress";
import { posIdentifyImageAction } from "@/services/actions/sales.action";
import { notify } from "@/services/utils/helpers/alerts";
import { safeAction } from "@/services/utils/safeAction";
import type {
  PosImageCandidate,
  PosImageIdentifyResult,
} from "@/services/types/sale_interface";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // Matches backend 8MB limit on /sales/pos/identify-image

export default function PosImageIdentifyModal({
  open,
  onClose,
  branchId,
  onConfirmCandidate,
}: {
  open: boolean;
  onClose: () => void;
  branchId: string;
  onConfirmCandidate: (candidate: PosImageCandidate) => void;
}) {
  const { t } = useT();
  const singleFlight = useSingleFlight();
  const ai = useAiProcessing("medicine_image");
  const lastFileRef = useRef<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PosImageIdentifyResult | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const revokePreview = () => {
    if (previewUrlRef.current && typeof URL.revokeObjectURL === "function") {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  };

  useEffect(() => () => revokePreview(), []);

  const handleClose = () => {
    ai.reset();
    revokePreview();
    setPreviewUrl(null);
    setErrorMsg(null);
    setResult(null);
    onClose();
  };

  const handleFile = async (rawFile: File | null | undefined) => {
    if (!branchId) {
      const msg = t("val.selectBranch");
      setErrorMsg(msg);
      notify.error(msg);
      return;
    }
    if (!rawFile || rawFile.size <= 0) {
      const msg = t("pos.aiImageRequired");
      setErrorMsg(msg);
      notify.error(msg);
      return;
    }
    if (!ALLOWED_IMAGE_TYPES.has(rawFile.type)) {
      const msg = t("pos.aiImageInvalidType");
      setErrorMsg(msg);
      notify.error(msg);
      return;
    }

    lastFileRef.current = rawFile;

    await singleFlight.run("pos-identify-image", async () => {
      const runId = ai.start();
      if (runId === null) return;
      setLoading(true);
      setErrorMsg(null);
      setResult(null);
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
        const nextUrl = URL.createObjectURL(compressed);
        previewUrlRef.current = nextUrl;
        setPreviewUrl(nextUrl);

        const fd = new FormData();
        fd.append("file", compressed, compressed.name || "medicine.jpg");
        fd.append("branchId", branchId);

        ai.enterServerPhase(runId);
        const res = await safeAction(() => posIdentifyImageAction(fd));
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
        setResult(res.data.data);
      } catch (err) {
        if (ai.isCurrentRun(runId)) {
          const msg =
            err instanceof Error ? err.message : t("app.errorGeneric");
          setErrorMsg(msg);
          ai.fail(runId, { status: 0, message: msg }, t("app.errorGeneric"));
        }
      } finally {
        setLoading(false);
      }
    });
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={t("pos.aiImageTitle")}
      size="lg"
      preventClose={loading || ai.state.isActive}
    >
      <div className="space-y-4">
        <p className="text-xs text-muted-foreground">{t("pos.aiImageHint")}</p>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-main-color/50 bg-main-color/10 px-4 text-sm font-semibold text-foreground hover:bg-main-color/20">
            <FiCamera className="size-4 text-main-color" />
            <span>
              {loading ? t("app.loading") : t("pos.aiImageUpload")}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              className="hidden"
              disabled={loading}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
                e.target.value = "";
              }}
            />
          </label>
          {previewUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt="Medicine package preview"
              className="h-14 w-14 rounded-xl border border-border object-cover"
            />
          )}
        </div>

        {(ai.state.isActive ||
          ai.state.status === "failed" ||
          ai.state.status === "timed_out") && (
          <div data-testid={ai.state.isActive ? "pos-image-loading" : "pos-image-error"}>
            <AIProcessingOverlay
              operationType="medicine_image"
              title={t("ai.img.title")}
              description={t("ai.img.description")}
              state={ai.state}
              stages={ai.stages}
              cancellable
              onCancel={() => {
                ai.cancel();
                setLoading(false);
              }}
              onRetry={() => {
                if (lastFileRef.current) void handleFile(lastFileRef.current);
              }}
              onDismiss={() => ai.reset()}
            />
          </div>
        )}

        {errorMsg &&
          !loading &&
          ai.state.status !== "failed" &&
          ai.state.status !== "timed_out" && (
            <div
              role="alert"
              data-testid="pos-image-error"
              className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs font-medium text-destructive"
            >
              <FiAlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

        {result && (
          <div className="space-y-3">
            {/* Extracted Packaging Info */}
            <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs space-y-1.5">
              <div className="flex items-center justify-between font-semibold">
                <span className="flex items-center gap-1.5">
                  <FiImage className="size-3.5 text-main-color" />
                  {t("pos.aiImageExtracted")}
                </span>
                <span className="num rounded bg-background px-2 py-0.5">
                  {t("pos.aiImageConfidence")}:{" "}
                  {Math.round(result.extracted.confidence * 100)}%
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-muted-foreground">
                {result.extracted.englishName && (
                  <div>EN: <strong className="text-foreground">{result.extracted.englishName}</strong></div>
                )}
                {result.extracted.arabicName && (
                  <div>AR: <strong className="text-foreground">{result.extracted.arabicName}</strong></div>
                )}
                {result.extracted.activeIngredient && (
                  <div>{t("medicine.activeIngredient")}: {result.extracted.activeIngredient}</div>
                )}
                {result.extracted.strength && (
                  <div>{t("medicine.concentration")}: {result.extracted.strength}</div>
                )}
                {result.extracted.dosageForm && (
                  <div>{t("medicine.dosageForm")}: {result.extracted.dosageForm}</div>
                )}
                {result.extracted.manufacturer && (
                  <div>{t("medicine.manufacturer")}: {result.extracted.manufacturer}</div>
                )}
              </div>
              {result.warnings.length > 0 && (
                <div className="flex flex-col gap-0.5 pt-1 text-amber-700 dark:text-amber-300">
                  {result.warnings.map((w, i) => (
                    <span key={i} className="flex items-center gap-1">
                      <FiAlertTriangle className="size-3 shrink-0" />
                      {w}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Ranked Candidates requiring Cashier Confirmation */}
            {result.candidates.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                {t("pos.aiImageNoMatch")}
              </div>
            ) : (
              <div className="divide-y divide-border rounded-xl border border-border">
                {result.candidates.map((cand) => (
                  <div
                    key={cand.medicineId}
                    className="flex flex-wrap items-center justify-between gap-3 p-3 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold">
                        <span>{cand.brandName}</span>
                        {cand.brandNameAr && (
                          <span className="text-xs font-normal text-muted-foreground">
                            ({cand.brandNameAr})
                          </span>
                        )}
                        <span className="num rounded bg-main-color/15 px-1.5 py-0.5 text-[11px] font-semibold text-main-color">
                          {Math.round(cand.confidence * 100)}%
                        </span>
                      </div>
                      <div className="text-muted-foreground">
                        {cand.concentration || "—"}
                        {cand.dosageForm ? ` · ${cand.dosageForm}` : ""}
                        {cand.manufacturer ? ` · ${cand.manufacturer}` : ""}
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge
                          value={
                            cand.availableQuantity > 0
                              ? cand.stockStatus
                              : "out_of_stock"
                          }
                          label={`${t("pos.available")}: ${cand.availableQuantity}`}
                        />
                        <Money minor={cand.sellingPriceMinor} className="font-bold" />
                      </div>
                    </div>

                    <AppButton
                      type="button"
                      size="sm"
                      disabled={cand.availableQuantity <= 0}
                      onClick={() => {
                        onConfirmCandidate(cand);
                        handleClose();
                      }}
                    >
                      <FiCheck className="size-3.5" />
                      {t("pos.aiImageConfirmAdd")}
                    </AppButton>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end">
          <AppButton type="button" variant="outline" onClick={handleClose}>
            {t("app.close")}
          </AppButton>
        </div>
      </div>
    </Modal>
  );
}
