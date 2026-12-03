"use client";

import { useEffect } from "react";
import { scannerKeyboardGuard } from "@/lib/scannerKeyboardGuard";

/**
 * Mounts a single centralized capture-phase keyboard guard for hardware barcode
 * scanners while the New Life Pharmacy application is active.
 *
 * Intercepts unmodified `F12` on both `keydown` and `keyup` at capture phase
 * (the earliest application-level event phase) and cleans up on unmount so
 * nothing outside the application is affected.
 */
export default function ScannerKeyboardGuardProvider() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      scannerKeyboardGuard.handleKeyDown(e);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      scannerKeyboardGuard.handleKeyUp(e);
    };
    const onBlur = () => {
      scannerKeyboardGuard.reset();
    };

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("blur", onBlur);

    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("blur", onBlur);
      scannerKeyboardGuard.reset();
    };
  }, []);

  return null;
}
