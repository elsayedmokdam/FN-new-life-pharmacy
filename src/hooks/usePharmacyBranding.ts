"use client";

import { useT } from "@/i18n/LocaleProvider";
import { useAppSelector } from "@/redux/store/hooks";
import type { BranchSummary } from "@/services/types/auth_interface";
import type { PharmacyProfile } from "@/services/types/settings_interface";

export interface ResolvedPharmacyBranding {
  /** True for Super Admin or unauthenticated sessions — always shows platform brand */
  isPlatformContext: boolean;
  displayName: string;
  platformName: string;
  commercialName: string | null;
  logoUrl: string | null;
  primaryPhone: string | null;
  address: string | null;
  taxRegistrationNumber: string | null;
  commercialRegistrationNumber: string | null;
  receiptHeader: string | null;
  receiptFooter: string | null;
  activeBranch: BranchSummary | null;
  profile: PharmacyProfile | null;
}

/**
 * Centralized tenant branding hook.
 * Strictly separates global platform identity ("New Life Pharmacy") for Super Admin
 * and guest routes from each Tenant Owner's customized pharmacy identity.
 */
export function usePharmacyBranding(): ResolvedPharmacyBranding {
  const { t } = useT();
  const userProfile = useAppSelector((s) => s.user.profile);
  const pharmacyProfile = useAppSelector((s) => s.user.pharmacyProfile ?? null);
  const branches = useAppSelector((s) => s.user.branches);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);

  const platformName = t("app.name");
  const isPlatformContext =
    !userProfile || userProfile.role === "super_admin";

  if (isPlatformContext) {
    return {
      isPlatformContext: true,
      displayName: platformName,
      platformName,
      commercialName: null,
      logoUrl: null,
      primaryPhone: null,
      address: null,
      taxRegistrationNumber: null,
      commercialRegistrationNumber: null,
      receiptHeader: null,
      receiptFooter: null,
      activeBranch: null,
      profile: null,
    };
  }

  const activeBranch =
    branches.find((b) => b._id === selectedBranchId) ??
    (branches.length === 1 ? branches[0] : null);

  const displayName =
    pharmacyProfile?.displayName?.trim() ||
    pharmacyProfile?.businessName?.trim() ||
    platformName;

  return {
    isPlatformContext: false,
    displayName,
    platformName,
    commercialName: pharmacyProfile?.commercialName ?? null,
    logoUrl: pharmacyProfile?.logoUrl ?? null,
    primaryPhone:
      activeBranch?.phone ||
      pharmacyProfile?.primaryPhone ||
      pharmacyProfile?.businessPhone ||
      null,
    address:
      activeBranch?.address ||
      pharmacyProfile?.address ||
      pharmacyProfile?.businessAddress ||
      null,
    taxRegistrationNumber: pharmacyProfile?.taxRegistrationNumber ?? null,
    commercialRegistrationNumber:
      pharmacyProfile?.commercialRegistrationNumber ?? null,
    receiptHeader:
      activeBranch?.receiptHeader || pharmacyProfile?.receiptHeader || null,
    receiptFooter:
      activeBranch?.receiptFooter || pharmacyProfile?.receiptFooter || null,
    activeBranch,
    profile: pharmacyProfile,
  };
}
