"use client";

import { useEffect, useRef } from "react";
import { useAppSelector } from "@/redux/store/hooks";
import { purgeAllClientCaches } from "@/lib/cacheInvalidation";

/**
 * Watches the authenticated user's identity, role, and permission fingerprint.
 * Whenever the user logs out, switches accounts, or receives permission changes,
 * immediately purges all in-memory query and UI-state caches so no sensitive
 * data can ever leak across accounts, tenants, or permission levels.
 */
export default function CacheSessionSync() {
  const profile = useAppSelector((s) => s.user.profile);

  const fingerprint = profile
    ? `${profile._id}:${profile.role}:${JSON.stringify(profile.permissions ?? {})}`
    : "signed_out";

  const prevRef = useRef<string | null>(null);

  useEffect(() => {
    if (prevRef.current === null) {
      prevRef.current = fingerprint;
      return;
    }
    if (prevRef.current !== fingerprint) {
      prevRef.current = fingerprint;
      purgeAllClientCaches();
    }
  }, [fingerprint]);

  return null;
}
