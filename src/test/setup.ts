import { afterEach } from "vitest";
import { purgeAllClientCaches } from "@/lib/cacheInvalidation";
import { scannerKeyboardGuard } from "@/lib/scannerKeyboardGuard";

afterEach(() => {
  purgeAllClientCaches();
  scannerKeyboardGuard.reset();
});
