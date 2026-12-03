"use client";

import { useMemo, useState, useTransition } from "react";
import {
  FiAlertCircle,
  FiEdit3,
  FiLink,
  FiPlus,
  FiRefreshCw,
} from "react-icons/fi";
import Modal from "@/components/shared/modal/Modal";
import AppButton from "@/components/shared/app-button/AppButton";
import AppForm from "@/components/shared/app-form/AppForm";
import AppInput from "@/components/shared/app-input/AppInput";
import AppMoneyInput from "@/components/shared/app-money-input/AppMoneyInput";
import AppSelectOptions from "@/components/shared/app-select-options/AppSelectOptions";
import MedicinePicker from "@/components/shared/medicine-picker/MedicinePicker";
import { useT } from "@/i18n/LocaleProvider";
import { useSingleFlight } from "@/hooks/useSingleFlight";
import {
  getDosageFormOptions,
  normalizeDosageFormClient,
} from "@/lib/dosageForm";
import { parseMinor } from "@/lib/money";
import $SCHEMAS_REPOSITORY from "@/schemas/schemas.repo";
import {
  addMedicineBarcodeAction,
  createMedicineAction,
} from "@/services/actions/medicines.action";
import { notify } from "@/services/utils/helpers/alerts";
import { isObjectId } from "@/services/utils/helpers/validators";
import type {
  BarcodeType,
  LookupMedicine,
  Medicine,
  ScanBarcodeResult,
} from "@/services/types/medicine_interface";
import GS1DataPreview from "./GS1DataPreview";

const FORM_COMPONENTS = {
  input: AppInput,
  money: AppMoneyInput,
  select: AppSelectOptions,
};

export interface UnknownBarcodeDialogProps {
  open: boolean;
  onClose: () => void;
  scanResult: ScanBarcodeResult | null;
  branchId?: string;
  /** Whether the current user has permission to create medicines or link barcodes (owner / super_admin). */
  canManage: boolean;
  /** Fired after a new medicine is created OR an unknown barcode is linked to an existing medicine. */
  onResolved: (medicine: Medicine, scanResult: ScanBarcodeResult) => void;
  /** Optional override when parent wants to open its own Create Medicine modal instead of inline creation. */
  onRequestCreateMedicine?: (scanResult: ScanBarcodeResult) => void;
  /** Fired when user chooses "Retry Scanning". */
  onRetryScan?: () => void;
  /** Fired when user submits a manually corrected barcode. */
  onManualBarcode?: (code: string) => void;
}

function UnknownBarcodeBody({
  scanResult,
  branchId,
  canManage,
  onClose,
  onResolved,
  onRequestCreateMedicine,
  onRetryScan,
  onManualBarcode,
}: Omit<UnknownBarcodeDialogProps, "open"> & {
  scanResult: ScanBarcodeResult;
}) {
  const { t } = useT();
  const [step, setStep] = useState<"choose" | "link" | "create" | "manual">(
    "choose",
  );
  const [selectedMed, setSelectedMed] = useState<LookupMedicine | null>(null);
  const [barcodeType, setBarcodeType] = useState<BarcodeType>("package");
  const [packageUnit, setPackageUnit] = useState("box");
  const [conversionFactor, setConversionFactor] = useState("1");
  const [manualInput, setManualInput] = useState(scanResult.parsed.barcode);
  const [pending, startTransition] = useTransition();
  const singleFlight = useSingleFlight();

  const schema = useMemo(
    () => $SCHEMAS_REPOSITORY.Pharmacy.medicineSchema(t),
    [t],
  );

  const firstSuggestion = scanResult.externalSuggestions?.[0];

  const handleLinkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMed) {
      notify.error(t("val.required"));
      return;
    }
    const factor = Math.max(1, parseInt(conversionFactor, 10) || 1);
    void singleFlight.run("link-barcode", () =>
      new Promise<void>((resolve) => {
        startTransition(async () => {
          try {
            const res = await addMedicineBarcodeAction(selectedMed._id, {
              barcode: scanResult.parsed.raw || scanResult.parsed.barcode,
              format: scanResult.parsed.format,
              barcodeType,
              packageUnit:
                packageUnit.trim() || selectedMed.unitOfMeasurement || "box",
              conversionFactor: factor,
              source: "scanner",
              isVerified: true,
            });
            if (!res.ok) return notify.apiError(res.error);
            if (!res.data.data?._id || !isObjectId(res.data.data._id)) {
              notify.error(t("app.errorGeneric"));
              return;
            }
            notify.success(t("scanner.linkSuccess"));
            onResolved(res.data.data, scanResult);
            onClose();
          } finally {
            resolve();
          }
        });
      }),
    );
  };

  const handleCreateSubmit = async (values: Record<string, string>) => {
    await singleFlight.run("create-unknown-medicine", async () => {
      const res = await createMedicineAction({
        brandName: values.brandName.trim(),
        brandNameAr: values.brandNameAr?.trim() || undefined,
        genericName: values.genericName?.trim() || undefined,
        barcode: values.barcode?.trim() || scanResult.parsed.barcode,
        activeIngredient: values.activeIngredient?.trim() || undefined,
        concentration: values.concentration?.trim() || undefined,
        dosageForm: values.dosageForm?.trim() || undefined,
        manufacturer: values.manufacturer?.trim() || undefined,
        unitOfMeasurement: values.unitOfMeasurement?.trim() || "box",
        defaultPurchasePriceMinor: values.purchasePriceMajor
          ? (parseMinor(values.purchasePriceMajor) ?? 0)
          : 0,
        defaultSellingPriceMinor: values.sellingPriceMajor
          ? (parseMinor(values.sellingPriceMajor) ?? 0)
          : 0,
        minStockThreshold: Number(values.minStockThreshold ?? 10),
      });
      if (!res.ok) return notify.apiError(res.error);
      if (!res.data.data?._id || !isObjectId(res.data.data._id)) {
        notify.error(t("app.errorGeneric"));
        return;
      }
      notify.success(t("app.createdSuccess"));
      onResolved(res.data.data, scanResult);
      onClose();
    });
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = manualInput.trim();
    if (code.length < 3) return;
    onClose();
    onManualBarcode?.(code);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-sm">
        <FiAlertCircle className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />
        <div className="space-y-0.5">
          <div className="font-bold text-foreground">
            {t("scanner.notRegistered")}
          </div>
          <p className="text-xs text-muted-foreground">
            {t("scanner.notRegisteredDesc")}
          </p>
        </div>
      </div>

      <GS1DataPreview parsed={scanResult.parsed} compact />

      {!!scanResult.externalSuggestions?.length && (
        <div className="space-y-1.5 rounded-xl border border-sky-500/35 bg-sky-500/10 p-3 text-xs">
          <div className="font-semibold text-sky-900 dark:text-sky-200">
            {t("scanner.externalSuggestions")}
          </div>
          {scanResult.externalSuggestions.map((s, idx) => (
            <div key={idx} className="text-muted-foreground">
              {s.brandName || "—"}
              {s.activeIngredient ? ` · ${s.activeIngredient}` : ""}
              {s.manufacturer ? ` · ${s.manufacturer}` : ""} ({t("scanner.unverified")})
            </div>
          ))}
        </div>
      )}

      {step === "choose" && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {canManage && (
            <AppButton
              type="button"
              onClick={() => {
                if (onRequestCreateMedicine) {
                  onClose();
                  onRequestCreateMedicine(scanResult);
                } else {
                  setStep("create");
                }
              }}
            >
              <FiPlus className="size-4" />
              {t("scanner.createNewMedicine")}
            </AppButton>
          )}
          {canManage && (
            <AppButton
              type="button"
              variant="outline"
              onClick={() => setStep("link")}
            >
              <FiLink className="size-4" />
              {t("scanner.linkExistingMedicine")}
            </AppButton>
          )}
          {onRetryScan && (
            <AppButton
              type="button"
              variant="outline"
              onClick={() => {
                onClose();
                onRetryScan();
              }}
            >
              <FiRefreshCw className="size-4" />
              {t("scanner.retryScan")}
            </AppButton>
          )}
          {onManualBarcode && (
            <AppButton
              type="button"
              variant="outline"
              onClick={() => setStep("manual")}
            >
              <FiEdit3 className="size-4" />
              {t("scanner.enterManually")}
            </AppButton>
          )}
        </div>
      )}

      {step === "link" && (
        <form onSubmit={handleLinkSubmit} className="space-y-3 border-t border-border pt-3">
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("pos.medicine")} *
            </label>
            <MedicinePicker
              value={selectedMed?._id ?? ""}
              selectedLabel={selectedMed?.brandName ?? ""}
              branchId={branchId}
              placeholder={t("scanner.selectMedicineToLink")}
              onSelect={(med) => {
                setSelectedMed(med);
                if (med?.unitOfMeasurement) setPackageUnit(med.unitOfMeasurement);
              }}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">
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
                <option value="manufacturer">{t("scanner.typeManufacturer")}</option>
                <option value="internal">{t("scanner.typeInternal")}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("scanner.packageUnit")}
              </label>
              <input
                type="text"
                maxLength={40}
                value={packageUnit}
                onChange={(e) => setPackageUnit(e.target.value)}
                placeholder="box / strip"
                className="h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs outline-none focus:border-ring"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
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
            <AppButton
              type="button"
              variant="outline"
              onClick={() => setStep("choose")}
            >
              {t("app.cancel")}
            </AppButton>
            <AppButton type="submit" loading={pending} disabled={!selectedMed}>
              <FiLink className="size-4" />
              {t("app.save")}
            </AppButton>
          </div>
        </form>
      )}

      {step === "create" && (
        <div className="border-t border-border pt-3">
          <AppForm
            key={`unknown-create-${scanResult.parsed.barcode}`}
            schema={schema}
            defaultValues={{
              brandName: firstSuggestion?.brandName ?? "",
              brandNameAr: "",
              genericName: firstSuggestion?.genericName ?? "",
              barcode: scanResult.parsed.barcode,
              activeIngredient: firstSuggestion?.activeIngredient ?? "",
              concentration: firstSuggestion?.concentration ?? "",
              dosageForm:
                normalizeDosageFormClient(firstSuggestion?.dosageForm) ||
                "Tablet",
              manufacturer: firstSuggestion?.manufacturer ?? "",
              unitOfMeasurement: "box",
              purchasePriceMajor: "",
              sellingPriceMajor: "",
              minStockThreshold: "10",
            }}
            components={FORM_COMPONENTS}
            buttonText={t("app.save")}
            onSubmit={handleCreateSubmit}
            layoutClassName="grid grid-cols-1 gap-3 sm:grid-cols-2"
            fields={[
              { name: "brandName", type: "input", label: `${t("medicine.brandName")} *` },
              { name: "brandNameAr", type: "input", label: t("medicine.brandNameAr") },
              { name: "genericName", type: "input", label: t("medicine.genericName") },
              {
                name: "barcode",
                type: "input",
                label: t("medicine.barcode"),
                props: { dir: "ltr" },
              },
              {
                name: "activeIngredient",
                type: "input",
                label: t("medicine.activeIngredient"),
              },
              { name: "concentration", type: "input", label: t("medicine.concentration") },
              {
                name: "dosageForm",
                type: "select",
                label: t("medicine.dosageForm"),
                props: { options: getDosageFormOptions(t) },
              },
              { name: "manufacturer", type: "input", label: t("medicine.manufacturer") },
              { name: "unitOfMeasurement", type: "input", label: t("medicine.unit") },
              {
                name: "purchasePriceMajor",
                type: "money",
                label: t("medicine.defaultPurchasePrice"),
              },
              {
                name: "sellingPriceMajor",
                type: "money",
                label: t("medicine.defaultSellingPrice"),
              },
            ]}
          />
        </div>
      )}

      {step === "manual" && (
        <form onSubmit={handleManualSubmit} className="space-y-3 border-t border-border pt-3">
          <input
            type="text"
            dir="ltr"
            autoFocus
            minLength={3}
            maxLength={256}
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder={t("scanner.inputPlaceholder")}
            className="h-10 w-full rounded-xl border border-input bg-background px-3 font-mono text-sm outline-none focus:border-ring"
          />
          <div className="flex justify-end gap-2">
            <AppButton
              type="button"
              variant="outline"
              onClick={() => setStep("choose")}
            >
              {t("app.cancel")}
            </AppButton>
            <AppButton type="submit" disabled={manualInput.trim().length < 3}>
              {t("scanner.checkBtn")}
            </AppButton>
          </div>
        </form>
      )}
    </div>
  );
}

export default function UnknownBarcodeDialog(props: UnknownBarcodeDialogProps) {
  const { t } = useT();
  return (
    <Modal
      open={props.open && Boolean(props.scanResult)}
      onClose={props.onClose}
      title={t("scanner.notRegistered")}
      size="lg"
    >
      {props.open && props.scanResult && (
        <UnknownBarcodeBody {...props} scanResult={props.scanResult} />
      )}
    </Modal>
  );
}
