"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { usePharmacyBranding } from "@/hooks/usePharmacyBranding";

/**
 * Keeps browser `document.title` synchronized live with the active tenant's
 * custom Pharmacy Display Name (or global "New Life Pharmacy" for Super Admin)
 * without requiring a page reload or re-login.
 */
export default function DocumentTitleSync() {
  const pathname = usePathname();
  const { displayName, isPlatformContext } = usePharmacyBranding();

  useEffect(() => {
    if (typeof document === "undefined" || !displayName) return;
    const current = document.title || "";
    const sep = " | ";
    const idx = current.lastIndexOf(sep);
    if (idx > 0) {
      const pagePart = current.slice(0, idx);
      const nextTitle = `${pagePart}${sep}${displayName}`;
      if (document.title !== nextTitle) {
        document.title = nextTitle;
      }
    } else if (current !== displayName) {
      document.title = displayName;
    }
  }, [displayName, isPlatformContext, pathname]);

  return null;
}
