"use client";

import { useState, useTransition } from "react";
import { FiCamera, FiCheck, FiEdit2, FiPlus, FiTrash2, FiX } from "react-icons/fi";
import Modal from "@/components/shared/modal/Modal";
import AppButton from "@/components/shared/app-button/AppButton";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import { useT } from "@/i18n/LocaleProvider";
import {
  addMedicineBarcodeAction,
  deleteMedicineBarcodeAction,
  updateMedicineBarcodeAction,
} from "@/services/actions/medicines.action";
import { confirmDialog, notify } from "@/services/utils/helpers/alerts";
import type {
  BarcodeType,
  Medicine,
  MedicineBarcodeRecord,
} from "@/services/types/medicine_interface";
import type { RoleType } from "@/services/types/enums";
import CameraScannerDialog from "./CameraScannerDialog";

export default function MedicineBarcodeManager({
  open,
  onClose,
  medicine,
  role,
  onUpdated,
}: {
  open: boolean;
  onClose: () => void;
  medicine: Medicine | null;
  role: RoleType;
  onUpdated: (updated: Medicine) => void;
}) {
  const { t } = useT();
  const [newBarcode, setNewBarcode] = useState("");
  const [barcodeType, setBarcodeType] = useState<BarcodeType>("package");
  const [packageUnit, setPackageUnit] = useState("");
  const [conversionFactor, setConversionFactor] = useState("1");
  const [cameraOpen, setCameraOpen] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editUnit, setEditUnit] = useState("");
  const [editFactor, setEditFactor] = useState("1");
  const [editType, setEditType] = useState<BarcodeType>("package");
  const [pending, startTransition] = useTransition();

  if (!medicine) return null;

  const records: MedicineBarcodeRecord[] = medicine.barcodes ?? [];

  const canModifyRecord = (rec: MedicineBarcodeRecord) => {
    if (!rec._id) return false;
    if (role === "super_admin") return true;
    return role === "owner" && rec.scope === "tenant";
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const code = newBarcode.trim();
    if (code.length < 3) return;
    const factor = Math.max(1, parseInt(conversionFactor, 10) || 1);
    startTransition(async () => {
      const res = await addMedicineBarcodeAction(medicine._id, {
        barcode: code,
        barcodeType,
        packageUnit: packageUnit.trim() || medicine.unitOfMeasurement || "box",
        conversionFactor: factor,
        source: "scanner",
      });
      if (!res.ok) return notify.apiError(res.error);
      notify.success(t("app.savedSuccess"));
      setNewBarcode("");
      setPackageUnit("");
      setConversionFactor("1");
      onUpdated(res.data.data);
    });
  };

  const handleSaveEdit = (barcodeId: string) => {
    const factor = Math.max(1, parseInt(editFactor, 10) || 1);
    startTransition(async () => {
      const res = await updateMedicineBarcodeAction(medicine._id, barcodeId, {
        barcodeType: editType,
        packageUnit: editUnit.trim() || "box",
        conversionFactor: factor,
      });
      if (!res.ok) return notify.apiError(res.error);
      notify.success(t("app.updatedSuccess"));
      setEditingId(null);
      onUpdated(res.data.data);
    });
  };

  const handleDeactivate = async (rec: MedicineBarcodeRecord) => {
    if (!rec._id) return;
    const ok = await confirmDialog({
      title: rec.barcode,
      text: t("scanner.confirmDeactivate"),
      confirmText: t("app.confirm"),
      cancelText: t("app.cancel"),
      danger: true,
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await deleteMedicineBarcodeAction(medicine._id, rec._id!);
      if (!res.ok) return notify.apiError(res.error);
      notify.success(t("app.updatedSuccess"));
      onUpdated(res.data.data);
    });
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={`${t("scanner.manageBarcodes")} — ${medicine.brandName}`}
        size="lg"
      >
        <div className="space-y-4">
          {/* Primary Barcode Summary */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 p-3 text-xs">
            <div>
              <div className="text-muted-foreground">{t("medicine.barcode")}</div>
              <div className="font-mono text-sm font-bold text-foreground" dir="ltr">
                {medicine.barcode || "—"}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-background px-2 py-0.5 font-medium">
                {medicine.unitOfMeasurement || "box"} (×1)
              </span>
              <StatusBadge value={medicine.scope} />
            </div>
          </div>

          {/* Registered Alternative / Package Barcodes */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-muted-foreground">
              {t("medicine.altBarcodes")} ({records.length})
            </div>

            {records.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                {t("scanner.noAltBarcodes")}
              </div>
            ) : (
              <div className="divide-y divide-border rounded-xl border border-border">
                {records.map((rec) => {
                  const isEditing = editingId === rec._id;
                  return (
                    <div
                      key={rec._id ?? rec.barcode}
                      className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-sm font-semibold" dir="ltr">
                            {rec.barcode}
                          </span>
                          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] uppercase">
                            {rec.format}
                          </span>
                          <StatusBadge value={rec.scope} />
                          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                            {rec.isVerified
                              ? t("scanner.verified")
                              : t("scanner.unverified")}
                          </span>
                        </div>
                        {!isEditing && (
                          <div className="text-muted-foreground">
                            {rec.barcodeType} · {rec.packageUnit} · ×
                            {rec.conversionFactor} {t("scanner.baseUnits")}
                          </div>
                        )}
                      </div>

                      {isEditing && rec._id ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            value={editType}
                            onChange={(e) =>
                              setEditType(e.target.value as BarcodeType)
                            }
                            className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                          >
                            <option value="package">{t("scanner.typePackage")}</option>
                            <option value="box">{t("scanner.typeBox")}</option>
                            <option value="strip">{t("scanner.typeStrip")}</option>
                            <option value="manufacturer">
                              {t("scanner.typeManufacturer")}
                            </option>
                            <option value="internal">{t("scanner.typeInternal")}</option>
                          </select>
                          <input
                            type="text"
                            value={editUnit}
                            onChange={(e) => setEditUnit(e.target.value)}
                            className="h-8 w-24 rounded-lg border border-input bg-background px-2 text-xs"
                          />
                          <input
                            type="number"
                            min={1}
                            max={10000}
                            dir="ltr"
                            value={editFactor}
                            onChange={(e) => setEditFactor(e.target.value)}
                            className="num h-8 w-16 rounded-lg border border-input bg-background px-2 text-xs"
                          />
                          <AppButton
                            type="button"
                            size="sm"
                            loading={pending}
                            onClick={() => handleSaveEdit(rec._id!)}
                          >
                            <FiCheck className="size-3.5" />
                          </AppButton>
                          <AppButton
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingId(null)}
                          >
                            <FiX className="size-3.5" />
                          </AppButton>
                        </div>
                      ) : (
                        canModifyRecord(rec) && (
                          <div className="flex items-center gap-1">
                            <AppButton
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setEditingId(rec._id);
                                setEditType(rec.barcodeType);
                                setEditUnit(rec.packageUnit);
                                setEditFactor(String(rec.conversionFactor));
                              }}
                            >
                              <FiEdit2 className="size-3.5" />
                            </AppButton>
                            <AppButton
                              type="button"
                              size="sm"
                              variant="destructive"
                              title={t("scanner.deactivateBarcode")}
                              onClick={() => void handleDeactivate(rec)}
                            >
                              <FiTrash2 className="size-3.5" />
                            </AppButton>
                          </div>
                        )
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Add New Barcode Form */}
          <form
            onSubmit={handleAdd}
            className="space-y-3 rounded-xl border border-border bg-muted/20 p-3.5"
          >
            <div className="text-xs font-bold">{t("medicine.addBarcode")}</div>
            <div className="flex gap-2">
              <input
                required
                minLength={3}
                maxLength={256}
                dir="ltr"
                value={newBarcode}
                onChange={(e) => setNewBarcode(e.target.value)}
                placeholder={t("scanner.inputPlaceholder")}
                className="h-10 flex-1 rounded-xl border border-input bg-background px-3 font-mono text-sm outline-none focus:border-ring"
              />
              <AppButton
                type="button"
                variant="outline"
                onClick={() => setCameraOpen(true)}
              >
                <FiCamera className="size-4" />
                {t("scanner.scanWithScanner")}
              </AppButton>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] text-muted-foreground">
                  {t("scanner.barcodeType")}
                </label>
                <select
                  value={barcodeType}
                  onChange={(e) => setBarcodeType(e.target.value as BarcodeType)}
                  className="h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs outline-none focus:border-ring"
                >
                  <option value="package">{t("scanner.typePackage")}</option>
                  <option value="box">{t("scanner.typeBox")}</option>
                  <option value="strip">{t("scanner.typeStrip")}</option>
                  <option value="manufacturer">
                    {t("scanner.typeManufacturer")}
                  </option>
                  <option value="internal">{t("scanner.typeInternal")}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-muted-foreground">
                  {t("scanner.packageUnit")}
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={packageUnit}
                  onChange={(e) => setPackageUnit(e.target.value)}
                  placeholder={medicine.unitOfMeasurement || "box"}
                  className="h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs outline-none focus:border-ring"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-muted-foreground">
                  {t("scanner.conversionFactor")}
                </label>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  dir="ltr"
                  value={conversionFactor}
                  onChange={(e) => setConversionFactor(e.target.value)}
                  className="num h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs outline-none focus:border-ring"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <AppButton type="button" variant="outline" onClick={onClose}>
                {t("app.close")}
              </AppButton>
              <AppButton
                type="submit"
                loading={pending}
                disabled={newBarcode.trim().length < 3}
              >
                <FiPlus className="size-4" />
                {t("app.save")}
              </AppButton>
            </div>
          </form>
        </div>
      </Modal>

      <CameraScannerDialog
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onDetect={(code) => setNewBarcode(code)}
      />
    </>
  );
}
