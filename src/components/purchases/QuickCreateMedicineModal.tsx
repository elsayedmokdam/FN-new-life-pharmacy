"use client";

import { useMemo } from "react";
import Modal from "@/components/shared/modal/Modal";
import AppForm from "@/components/shared/app-form/AppForm";
import AppInput from "@/components/shared/app-input/AppInput";
import AppMoneyInput from "@/components/shared/app-money-input/AppMoneyInput";
import AppSelectOptions from "@/components/shared/app-select-options/AppSelectOptions";
import { useT } from "@/i18n/LocaleProvider";
import { getDosageFormOptions } from "@/lib/dosageForm";
import { parseMinor } from "@/lib/money";
import $SCHEMAS_REPOSITORY from "@/schemas/schemas.repo";
import { createMedicineAction } from "@/services/actions/medicines.action";
import { notify } from "@/services/utils/helpers/alerts";
import { isObjectId } from "@/services/utils/helpers/validators";
import type { Medicine } from "@/services/types/medicine_interface";

const FORM_COMPONENTS = {
  input: AppInput,
  money: AppMoneyInput,
  select: AppSelectOptions,
};

const looksLikeBarcode = (s: string) =>
  /^[0-9]{6,20}$/.test(s.trim()) || s.trim().startsWith("(01)");

const hasArabicChars = (s: string) => /[\u0600-\u06FF]/.test(s);

/**
 * Reusable inline modal to register a new medicine in the Medicine Catalog
 * directly from a Purchase Invoice row without resetting or losing invoice data.
 * Never mutates inventory — stock only increases once the purchase invoice is approved.
 */
export default function QuickCreateMedicineModal({
  open,
  initialQuery = "",
  onClose,
  onCreated,
}: {
  open: boolean;
  initialQuery?: string;
  onClose: () => void;
  onCreated: (medicine: Medicine) => void;
}) {
  const { t } = useT();
  const schema = useMemo(
    () => $SCHEMAS_REPOSITORY.Pharmacy.medicineSchema(t),
    [t],
  );

  const trimmed = initialQuery.trim();
  const isBarcodeQuery = looksLikeBarcode(trimmed);
  const isArabicQuery = !isBarcodeQuery && hasArabicChars(trimmed);

  const handleSubmit = async (values: Record<string, string>) => {
    const res = await createMedicineAction({
      brandName: values.brandName.trim(),
      brandNameAr: values.brandNameAr?.trim() || undefined,
      genericName: values.genericName?.trim() || undefined,
      barcode: values.barcode?.trim() || undefined,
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
    const created = res.data.data;
    if (!created?._id || !isObjectId(created._id)) {
      notify.error(t("app.errorGeneric"));
      return;
    }
    notify.success(t("app.createdSuccess"));
    onCreated(created);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("medicine.newMedicine")}
      size="lg"
    >
      {open && (
        <AppForm
          key={`quick-create-med-${trimmed}`}
          schema={schema}
          defaultValues={{
            brandName: isBarcodeQuery ? "" : trimmed,
            brandNameAr: isArabicQuery ? trimmed : "",
            genericName: "",
            barcode: isBarcodeQuery ? trimmed : "",
            activeIngredient: "",
            concentration: "",
            dosageForm: "Tablet",
            manufacturer: "",
            unitOfMeasurement: "box",
            purchasePriceMajor: "",
            sellingPriceMajor: "",
            minStockThreshold: "10",
          }}
          components={FORM_COMPONENTS}
          buttonText={t("app.save")}
          onSubmit={handleSubmit}
          layoutClassName="grid grid-cols-1 gap-3 sm:grid-cols-2"
          fields={[
            {
              name: "brandName",
              type: "input",
              label: `${t("medicine.brandName")} *`,
            },
            {
              name: "brandNameAr",
              type: "input",
              label: t("medicine.brandNameAr"),
            },
            {
              name: "genericName",
              type: "input",
              label: t("medicine.genericName"),
            },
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
            {
              name: "concentration",
              type: "input",
              label: t("medicine.concentration"),
            },
            {
              name: "dosageForm",
              type: "select",
              label: t("medicine.dosageForm"),
              props: {
                options: getDosageFormOptions(t),
              },
            },
            {
              name: "manufacturer",
              type: "input",
              label: t("medicine.manufacturer"),
            },
            {
              name: "unitOfMeasurement",
              type: "input",
              label: t("medicine.unit"),
            },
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
      )}
    </Modal>
  );
}
