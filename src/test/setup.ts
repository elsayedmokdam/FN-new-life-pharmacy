import { afterEach } from "vitest";
import { purgeAllClientCaches } from "@/lib/cacheInvalidation";

afterEach(() => {
  purgeAllClientCaches();
});
