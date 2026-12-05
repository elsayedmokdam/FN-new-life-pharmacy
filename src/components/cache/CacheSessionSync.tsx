"use client";

import { useEffect, useRef } from "react";
import { useAppDispatch, useAppSelector } from "@/redux/store/hooks";
import { setPharmacyProfile } from "@/redux/store/slices/userSlice";
import { purgeAllClientCaches } from "@/lib/cacheInvalidation";

/**
 * Watches the authenticated user's identity, tenant ownerId, role, and permission fingerprint.
 * Whenever the user logs out, switches accounts/tenants, or receives permission changes,
 * immediately purges all in-memory query/UI caches and clears stale branding state so no
 * sensitive data or branding can ever leak across accounts, tenants, or permission levels.
 */
export default function CacheSessionSync() {
  const dispatch = useAppDispatch();
  const profile = useAppSelector((s) => s.user.profile);

  const fingerprint = profile
    ? `${profile._id}:${profile.ownerId ?? "platform"}:${profile.role}:${JSON.stringify(profile.permissions ?? {})}`
    : "signed_out";

  const ownerKey = profile
    ? `${profile.role === "super_admin" ? "platform" : (profile.ownerId ?? "none")}`
    : "signed_out";

  const prevRef = useRef<string | null>(null);
  const prevOwnerRef = useRef<string | null>(null);

  useEffect(() => {
    if (prevRef.current === null) {
      prevRef.current = fingerprint;
      prevOwnerRef.current = ownerKey;
      return;
    }
    if (prevRef.current !== fingerprint) {
      prevRef.current = fingerprint;
      purgeAllClientCaches();
      if (
        !profile ||
        profile.role === "super_admin" ||
        prevOwnerRef.current !== ownerKey
      ) {
        dispatch(setPharmacyProfile(null));
      }
      prevOwnerRef.current = ownerKey;
    }
  }, [fingerprint, ownerKey, profile, dispatch]);

  return null;
}
