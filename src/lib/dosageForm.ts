import type { TFn } from "@/i18n/dictionaries";
import type { DosageForm, PackagingType } from "@/services/types/enums";

export const CANONICAL_DOSAGE_FORMS: readonly DosageForm[] = [
  "Tablet",
  "Capsule",
  "Syrup",
  "Injection",
  "Cream",
  "Ointment",
  "Suppository",
  "Drops",
  "Spray",
  "Suspension",
  "Gel",
  "Sachet",
  "Ampoule",
  "Vial",
  "Inhaler",
  "Lotion",
  "Solution",
  "Powder",
  "Other",
] as const;

const ALIAS_TO_CANONICAL: Record<string, DosageForm> = {
  tablet: "Tablet",
  tablets: "Tablet",
  tab: "Tablet",
  tabs: "Tablet",
  capsule: "Capsule",
  capsules: "Capsule",
  cap: "Capsule",
  caps: "Capsule",
  syrup: "Syrup",
  syrups: "Syrup",
  injection: "Injection",
  injections: "Injection",
  inj: "Injection",
  cream: "Cream",
  creams: "Cream",
  ointment: "Ointment",
  ointments: "Ointment",
  oint: "Ointment",
  suppository: "Suppository",
  suppositories: "Suppository",
  supp: "Suppository",
  ovule: "Suppository",
  ovules: "Suppository",
  drops: "Drops",
  drop: "Drops",
  spray: "Spray",
  sprays: "Spray",
  suspension: "Suspension",
  susp: "Suspension",
  gel: "Gel",
  gels: "Gel",
  sachet: "Sachet",
  sachets: "Sachet",
  ampoule: "Ampoule",
  ampoules: "Ampoule",
  vial: "Vial",
  vials: "Vial",
  inhaler: "Inhaler",
  inhalers: "Inhaler",
  lotion: "Lotion",
  solution: "Solution",
  soln: "Solution",
  powder: "Powder",
  other: "Other",
  // Arabic aliases
  أقراص: "Tablet",
  اقراص: "Tablet",
  قرص: "Tablet",
  كبسولات: "Capsule",
  كبسولة: "Capsule",
  شراب: "Syrup",
  حقن: "Injection",
  كريم: "Cream",
  مرهم: "Ointment",
  لبوس: "Suppository",
  تحاميل: "Suppository",
  نقط: "Drops",
  بخاخ: "Spray",
  معلق: "Suspension",
  جل: "Gel",
  أكياس: "Sachet",
  فوار: "Sachet",
  أمبول: "Ampoule",
  فيال: "Vial",
  لوشن: "Lotion",
  محلول: "Solution",
  بودرة: "Powder",
  أخرى: "Other",
};

/**
 * Normalizes legacy plural/Arabic dosage form values to canonical `DosageForm`.
 * Returns `""` if input is empty or a legacy standalone `"Tube"` (forcing explicit selection on edit).
 */
export function normalizeDosageFormClient(raw?: string | null): string {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return "";
  if (/^(?:tubes?|أنبوب|انبوب)$/i.test(trimmed)) return "";
  return ALIAS_TO_CANONICAL[trimmed.toLowerCase()] ?? trimmed;
}

/**
 * Normalizes legacy packagingType (e.g. historical `"tube"`) into a supported `PackagingType`.
 */
export function normalizePackagingTypeClient(
  raw?: string | null,
  dosageForm?: string | null,
  isStripBased?: boolean,
): PackagingType {
  if (raw && raw !== "tube") {
    return raw as PackagingType;
  }
  const normForm = normalizeDosageFormClient(dosageForm);
  if (normForm === "Cream") return "cream";
  if (normForm === "Ointment") return "ointment";
  if (normForm === "Suppository") return "suppository";
  if (isStripBased) return "strip_pack";
  return "whole_pack";
}

/**
 * Formats any canonical, plural, or legacy dosage form for localized Arabic/English UI display.
 */
export function formatDosageFormLabel(raw: string | null | undefined, t: TFn): string {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return "";
  const canonical = ALIAS_TO_CANONICAL[trimmed.toLowerCase()];
  if (canonical) {
    return t(`dosageForm.${canonical}`);
  }
  return trimmed;
}

export function getDosageFormOptions(t: TFn): Array<{ value: DosageForm; label: string }> {
  return CANONICAL_DOSAGE_FORMS.map((val) => ({
    value: val,
    label: t(`dosageForm.${val}`),
  }));
}

export function getPackagingTypeOptions(
  t: TFn,
): Array<{ value: PackagingType; label: string }> {
  return [
    { value: "whole_pack", label: t("packaging.opt.whole_pack") },
    { value: "strip_pack", label: t("packaging.opt.strip_pack") },
    { value: "bottle", label: t("packaging.opt.bottle") },
    { value: "cream", label: t("packaging.opt.cream") },
    { value: "ointment", label: t("packaging.opt.ointment") },
    { value: "suppository", label: t("packaging.opt.suppository") },
    { value: "ampoule", label: t("packaging.opt.ampoule") },
    { value: "vial", label: t("packaging.opt.vial") },
    { value: "sachet", label: t("packaging.opt.sachet") },
    { value: "other", label: t("packaging.opt.other") },
  ];
}
