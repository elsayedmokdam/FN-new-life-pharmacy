import type { PackagingType } from "@/services/types/enums";

export function computeStripPriceMinor(
  packSellingPriceMinor: number,
  stripsPerPack: number,
  overrideStripPriceMinor?: number | null,
): number {
  const s = Math.max(1, Math.trunc(stripsPerPack || 1));
  if (s <= 1) return Math.max(0, Math.trunc(packSellingPriceMinor || 0));
  if (
    overrideStripPriceMinor !== null &&
    overrideStripPriceMinor !== undefined &&
    overrideStripPriceMinor > 0
  ) {
    return Math.trunc(overrideStripPriceMinor);
  }
  const p = Math.max(0, Math.trunc(packSellingPriceMinor || 0));
  return Math.floor((p + Math.floor(s / 2)) / s);
}

export function decomposeStockUnits(
  totalBaseUnits: number,
  stripsPerPack = 1,
  isStripBased = false,
) {
  const total = Math.max(0, Math.trunc(totalBaseUnits || 0));
  const s = isStripBased ? Math.max(2, Math.trunc(stripsPerPack || 1)) : 1;
  if (!isStripBased || s <= 1) {
    return {
      isStripBased: false,
      stripsPerPack: 1,
      totalBaseUnits: total,
      completePacks: total,
      looseStrips: 0,
    };
  }
  return {
    isStripBased: true,
    stripsPerPack: s,
    totalBaseUnits: total,
    completePacks: Math.floor(total / s),
    looseStrips: total % s,
  };
}

const NON_STRIP_RX =
  /\b(?:cream|oint(?:ment)?|gel|balm|paste|foam|syrup|susp(?:ension)?|elixir|solution|soln|drops?|spray|mouthwash|lotion|shampoo|inhaler|amp(?:oule)?s?|inj(?:ection)?|vials?|sachets?|powder|supp(?:ositor(?:y|ies))?|ovules?|bottle|tube)\b|كريم|مرهم|جل|شراب|معلق|نقط|بخاخ|لوشن|أمبول|امبول|حقن|فيال|أكياس|فوار|لبوس/i;

const STRIP_RX =
  /\b(?:f\.?c\.?\s*tabs?|tabs?|tablets?|caps?|capsules?|caplets?|pills?|lozenges?|strips?)\b|أقراص|اقراص|قرص|كبسولات|كبسولة|شريط/i;

export function inferDefaultPackaging(params: {
  nameEn?: string;
  nameAr?: string;
  dosageForm?: string;
  units?: number;
}): {
  isStripBased: boolean;
  stripsPerPack: number;
  packagingType: PackagingType;
} {
  const combined = `${params.dosageForm || ""} ${params.nameEn || ""} ${params.nameAr || ""}`;
  const u = Math.max(1, Math.trunc(params.units || 1));
  if (/\b(?:oint(?:ments?)?)\b|مرهم/i.test(combined)) {
    return { isStripBased: false, stripsPerPack: 1, packagingType: "ointment" };
  }
  if (/\b(?:creams?)\b|كريم/i.test(combined)) {
    return { isStripBased: false, stripsPerPack: 1, packagingType: "cream" };
  }
  if (/\b(?:supp(?:ositor(?:y|ies))?|ovules?)\b|لبوس|تحاميل/i.test(combined)) {
    return { isStripBased: false, stripsPerPack: 1, packagingType: "suppository" };
  }
  if (NON_STRIP_RX.test(combined)) {
    return { isStripBased: false, stripsPerPack: 1, packagingType: "whole_pack" };
  }
  if (STRIP_RX.test(combined) && u >= 2 && u <= 100) {
    return { isStripBased: true, stripsPerPack: u, packagingType: "strip_pack" };
  }
  return { isStripBased: false, stripsPerPack: 1, packagingType: "whole_pack" };
}
