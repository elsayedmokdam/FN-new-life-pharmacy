"use client";

import { useState } from "react";
import { FiCheckCircle, FiPaperclip, FiPlus, FiTrash2 } from "react-icons/fi";
import Modal from "@/components/shared/modal/Modal";
import AppButton from "@/components/shared/app-button/AppButton";
import { useT } from "@/i18n/LocaleProvider";
import { useAppSelector } from "@/redux/store/hooks";
import { createOwnerServiceRequestAction } from "@/services/actions/platformServices.action";
import { notify } from "@/services/utils/helpers/alerts";
import type {
  OwnerServiceRequest,
  PlatformServiceItem,
} from "@/services/types/platformService_interface";
import {
  formatServicePricingLabel,
  getLocalizedServiceText,
} from "./serviceDisplay.util";

interface SelectedServiceLine {
  service: PlatformServiceItem;
  quantity: number;
  notes: string;
}

export default function OwnerServiceRequestModal({
  open,
  onClose,
  initialService,
  allServices,
  onSubmitted,
}: {
  open: boolean;
  onClose: () => void;
  initialService: PlatformServiceItem | null;
  allServices: PlatformServiceItem[];
  onSubmitted?: (req: OwnerServiceRequest) => void;
}) {
  const { t, locale } = useT();
  const branches = useAppSelector((s) => s.user.branches);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);

  const [prevSig, setPrevSig] = useState("");
  const [lines, setLines] = useState<SelectedServiceLine[]>([]);
  const [addServiceId, setAddServiceId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [address, setAddress] = useState("");
  const [alternativePhone, setAlternativePhone] = useState("");
  const [preferredContactTime, setPreferredContactTime] = useState("");
  const [additionalDetails, setAdditionalDetails] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const sig = open ? `open:${initialService?._id ?? "none"}` : "";
  if (open && sig !== prevSig) {
    setPrevSig(sig);
    setLines(
      initialService
        ? [{ service: initialService, quantity: 1, notes: "" }]
        : [],
    );
    const defBranch = selectedBranchId || branches[0]?._id || "";
    setBranchId(defBranch);
    const bObj = branches.find((b) => b._id === defBranch);
    setAddress(bObj?.address || "");
    setAlternativePhone("");
    setPreferredContactTime("");
    setAdditionalDetails("");
    setFiles([]);
    setAddServiceId("");
  } else if (!open && prevSig !== "") {
    setPrevSig("");
  }

  const availableToAdd = allServices.filter(
    (s) => !lines.some((l) => l.service._id === s._id),
  );

  const handleAddLine = () => {
    if (!addServiceId) return;
    const found = allServices.find((s) => s._id === addServiceId);
    if (!found) return;
    setLines((prev) => [...prev, { service: found, quantity: 1, notes: "" }]);
    setAddServiceId("");
  };

  const handleSubmit = async () => {
    if (!lines.length || submitting) return;
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append(
        "items",
        JSON.stringify(
          lines.map((l) => ({
            serviceId: l.service._id,
            quantity: l.service.allowQuantity ? Math.max(1, l.quantity) : 1,
            ...(l.notes.trim() ? { notes: l.notes.trim() } : {}),
          })),
        ),
      );
      if (branchId) fd.append("branchId", branchId);
      if (address.trim()) fd.append("address", address.trim());
      if (alternativePhone.trim()) {
        fd.append("alternativePhone", alternativePhone.trim());
      }
      if (preferredContactTime.trim()) {
        fd.append("preferredContactTime", preferredContactTime.trim());
      }
      if (additionalDetails.trim()) {
        fd.append("additionalDetails", additionalDetails.trim());
      }
      fd.append(
        "idempotencyKey",
        `srv-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      );
      for (const f of files.slice(0, 5)) {
        fd.append("attachments", f);
      }

      const res = await createOwnerServiceRequestAction(fd);
      if (!res.ok) {
        notify.apiError(res.error);
        return;
      }
      notify.success(
        `${t("services.requestSubmittedSuccess")} (${res.data.data.requestNumber})`,
      );
      onSubmitted?.(res.data.data);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("services.requestModalTitle")}
      size="lg"
    >
      <div className="space-y-3.5 text-xs">
        <p className="rounded-xl border border-sky-500/25 bg-sky-500/5 px-3 py-2 text-muted-foreground">
          {t("services.noAutoBillingHint")}
        </p>

        {/* Selected Services List (Supports Multi-Service Requests) */}
        <div className="space-y-2">
          <div className="font-bold text-foreground">
            {t("services.selectedServices")} ({lines.length})
          </div>
          {lines.map((line, idx) => {
            const { name } = getLocalizedServiceText(line.service, locale);
            return (
              <div
                key={line.service._id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/20 p-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-foreground">
                    {name}
                  </div>
                  <div className="text-[11px] text-main-color">
                    {formatServicePricingLabel(line.service, t, locale)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {line.service.allowQuantity && (
                    <label className="flex items-center gap-1">
                      <span className="text-muted-foreground">
                        {t("pos.qty")}:
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={1000}
                        value={line.quantity}
                        onChange={(e) => {
                          const q = Math.max(
                            1,
                            Math.floor(Number(e.target.value) || 1),
                          );
                          setLines((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, quantity: q } : x,
                            ),
                          );
                        }}
                        className="num h-8 w-16 rounded-lg border border-input bg-background px-2 text-xs"
                      />
                    </label>
                  )}
                  {lines.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setLines((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="rounded-lg p-1.5 text-destructive hover:bg-destructive/10"
                    >
                      <FiTrash2 className="size-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {availableToAdd.length > 0 && (
            <div className="flex items-center gap-2">
              <select
                value={addServiceId}
                onChange={(e) => setAddServiceId(e.target.value)}
                className="h-9 flex-1 rounded-xl border border-input bg-background px-3 text-xs"
              >
                <option value="">{t("services.addAnotherServicePlaceholder")}</option>
                {availableToAdd.map((s) => (
                  <option key={s._id} value={s._id}>
                    {getLocalizedServiceText(s, locale).name}
                  </option>
                ))}
              </select>
              <AppButton
                size="sm"
                variant="outline"
                disabled={!addServiceId}
                onClick={handleAddLine}
              >
                <FiPlus className="size-3.5" />
                {t("services.addServiceBtn")}
              </AppButton>
            </div>
          )}
        </div>

        {/* Branch, Address & Contact Preferences */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-medium text-muted-foreground">
              {t("services.preferredBranch")} ({t("app.optional")})
            </label>
            <select
              value={branchId}
              onChange={(e) => {
                setBranchId(e.target.value);
                const found = branches.find((b) => b._id === e.target.value);
                if (found?.address) setAddress(found.address);
              }}
              className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs"
            >
              <option value="">{t("services.allBranchesOrGeneral")}</option>
              {branches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block font-medium text-muted-foreground">
              {t("services.alternativePhone")} ({t("app.optional")})
            </label>
            <input
              type="tel"
              dir="ltr"
              value={alternativePhone}
              onChange={(e) => setAlternativePhone(e.target.value)}
              placeholder="+201..."
              className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block font-medium text-muted-foreground">
              {t("services.pharmacyAddress")}
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block font-medium text-muted-foreground">
              {t("services.preferredContactTime")} ({t("app.optional")})
            </label>
            <input
              type="text"
              value={preferredContactTime}
              onChange={(e) => setPreferredContactTime(e.target.value)}
              placeholder={t("services.preferredTimePlaceholder")}
              className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block font-medium text-muted-foreground">
            {t("services.additionalDetails")}
          </label>
          <textarea
            rows={3}
            value={additionalDetails}
            onChange={(e) => setAdditionalDetails(e.target.value)}
            placeholder={t("services.additionalDetailsPlaceholder")}
            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
          />
        </div>

        <div className="rounded-xl border border-dashed p-3">
          <label className="mb-1 flex items-center gap-1.5 font-medium text-muted-foreground">
            <FiPaperclip className="size-3.5" />
            {t("services.attachFilesLabel")} (JPEG / PNG / WEBP / PDF, max 5)
          </label>
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={(e) =>
              setFiles(Array.from(e.target.files ?? []).slice(0, 5))
            }
            className="text-xs"
          />
          {files.length > 0 && (
            <div className="mt-1.5 text-[11px] text-muted-foreground">
              {files.map((f) => f.name).join(", ")}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <AppButton variant="outline" onClick={onClose}>
            {t("app.cancel")}
          </AppButton>
          <AppButton
            disabled={!lines.length}
            loading={submitting}
            onClick={handleSubmit}
          >
            <FiCheckCircle className="size-4" />
            {t("services.submitRequestBtn")}
          </AppButton>
        </div>
      </div>
    </Modal>
  );
}
