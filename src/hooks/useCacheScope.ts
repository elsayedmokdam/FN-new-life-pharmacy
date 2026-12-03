"use client";

import { useAppSelector } from "@/redux/store/hooks";
import { buildCacheScope } from "@/lib/queryCache";

export function useCacheScope(branchIdOverride?: string | null) {
  const profile = useAppSelector((s) => s.user.profile);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);

  const userId = profile?._id ?? "anon";
  const ownerId =
    (profile as { ownerId?: string } | null)?.ownerId ?? profile?._id ?? "global";
  const role = profile?.role ?? "guest";
  const effectiveBranchId =
    branchIdOverride !== undefined ? (branchIdOverride || "") : selectedBranchId;

  const userScope = `${userId}:${ownerId}:${role}`;
  const queryScope = buildCacheScope({
    userId: `${userId}:${role}`,
    ownerId,
    branchId: effectiveBranchId,
  });

  return {
    userId,
    ownerId,
    role,
    branchId: effectiveBranchId,
    userScope,
    queryScope,
  };
}
