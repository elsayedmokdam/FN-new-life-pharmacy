"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCacheScope } from "./useCacheScope";
import {
  buildDraftKey,
  cleanupExpiredDrafts,
  clearDraft as clearStoredDraft,
  DEFAULT_DRAFT_TTL_MS,
  getBrowserTabId,
  getDraft as readStoredDraft,
  saveDraft as writeStoredDraft,
  type DraftEnvelope,
  type DraftIdentity,
} from "@/lib/draftStorage";

export type DraftSaveStatus =
  | "idle"
  | "unsaved"
  | "saving"
  | "saved"
  | "restored"
  | "conflict"
  | "error"
  | "expired";

const ACTIVE_DRAFT_KEYS = new Set<string>();

export interface UseAutoSaveDraftOptions<T> {
  formType: string;
  draftId?: string;
  /** Pass branchId for branch-scoped forms; omit or pass null for pharmacy-wide forms */
  branchId?: string | null;
  data: T;
  /** Return true only when `data` contains meaningful user-entered changes worth saving */
  isDirty: boolean;
  /** Disable persistence (e.g. while viewing read-only or closed modal) */
  enabled?: boolean;
  schemaVersion?: number;
  migrate?: (oldData: unknown, oldVersion: number) => T | null;
  debounceMs?: number;
  ttlMs?: number;
  /** Called when user explicitly clicks "Restore Draft" or resolves a conflict by loading latest */
  onRestore: (restoredData: T) => void;
  /** Optional custom storage (useful for tests) */
  storage?: Storage | null;
  /** Optional explicit scope override (useful for tests outside Redux) */
  scopeOverride?: { ownerId: string; userId: string };
}

export interface AutoSaveDraftController<T> {
  draftKey: string;
  status: DraftSaveStatus;
  lastSavedAt: number | null;
  pendingDraft: DraftEnvelope<T> | null;
  conflictDraft: DraftEnvelope<T> | null;
  expiredAt: number | null;
  errorReason: string | null;
  restoreDraft: () => void;
  discardDraft: () => void;
  startNew: () => void;
  clearDraftOnSuccess: () => void;
  flushNow: () => void;
  resolveConflictKeepMine: () => void;
  resolveConflictLoadLatest: () => void;
  dismissExpiredNotice: () => void;
}

/**
 * Reusable application-wide auto-save and draft recovery hook.
 *
 * - Strictly isolated by tenant (`ownerId`), authenticated user (`userId`), `branchId`, `formType`, and `draftId`.
 * - Debounces writes (default 700ms) and NEVER marks "saved" until storage write actually succeeds.
 * - Prompts user before restoring an existing draft (never silently overwrites active form data).
 * - Detects multi-tab revision conflicts via revision checks + `storage` events.
 * - Clears drafts ONLY when caller invokes `clearDraftOnSuccess()` after confirmed backend success.
 */
export function useAutoSaveDraft<T>({
  formType,
  draftId = "new",
  branchId = null,
  data,
  isDirty,
  enabled = true,
  schemaVersion = 1,
  migrate,
  debounceMs = 700,
  ttlMs = DEFAULT_DRAFT_TTL_MS,
  onRestore,
  storage,
  scopeOverride,
}: UseAutoSaveDraftOptions<T>): AutoSaveDraftController<T> {
  const cacheScope = useCacheScope(branchId);
  const ownerId = scopeOverride?.ownerId ?? cacheScope.ownerId;
  const userId = scopeOverride?.userId ?? cacheScope.userId;

  const identity: DraftIdentity = useMemo(
    () => ({
      ownerId,
      userId,
      branchId,
      formType,
      draftId,
    }),
    [ownerId, userId, branchId, formType, draftId],
  );

  const draftKey = useMemo(() => buildDraftKey(identity), [identity]);
  const [status, setStatus] = useState<DraftSaveStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [pendingDraft, setPendingDraft] = useState<DraftEnvelope<T> | null>(
    null,
  );
  const [conflictDraft, setConflictDraft] = useState<DraftEnvelope<T> | null>(
    null,
  );
  const [expiredAt, setExpiredAt] = useState<number | null>(null);
  const [errorReason, setErrorReason] = useState<string | null>(null);

  const revisionRef = useRef<number | null>(null);
  const dataRef = useRef<T>(data);
  const onRestoreRef = useRef(onRestore);
  const migrateRef = useRef(migrate);
  const pendingDraftRef = useRef<DraftEnvelope<T> | null>(null);
  const conflictRef = useRef<DraftEnvelope<T> | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressNextSaveRef = useRef(false);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);
  useEffect(() => {
    onRestoreRef.current = onRestore;
  }, [onRestore]);
  useEffect(() => {
    migrateRef.current = migrate;
  }, [migrate]);
  useEffect(() => {
    pendingDraftRef.current = pendingDraft;
  }, [pendingDraft]);
  useEffect(() => {
    conflictRef.current = conflictDraft;
  }, [conflictDraft]);

  // Register active draft key so expired cleanup never removes an actively edited draft
  useEffect(() => {
    if (!enabled) return;
    ACTIVE_DRAFT_KEYS.add(draftKey);
    cleanupExpiredDrafts({ activeKeys: ACTIVE_DRAFT_KEYS, storage });
    return () => {
      ACTIVE_DRAFT_KEYS.delete(draftKey);
    };
  }, [draftKey, enabled, storage]);

  const hasExplicitScope = Boolean(scopeOverride?.ownerId && scopeOverride?.userId);

  // Inspect storage for existing draft when identity changes or form activates
  useEffect(() => {
    if (!enabled) return;
    if (userId === "anon" && !hasExplicitScope) return;

    const existing = readStoredDraft<T>(identity, {
      expectedVersion: schemaVersion,
      migrate: migrateRef.current,
      storage,
    });

    if (existing.status === "found") {
      revisionRef.current = existing.envelope.revision;
      setPendingDraft(existing.envelope);
      setLastSavedAt(existing.envelope.updatedAt);
      setExpiredAt(null);
      setConflictDraft(null);
    } else if (existing.status === "expired") {
      revisionRef.current = null;
      setPendingDraft(null);
      setExpiredAt(existing.expiredAt);
      setStatus("expired");
    } else {
      revisionRef.current = null;
      setPendingDraft(null);
      setExpiredAt(null);
    }
  }, [draftKey, enabled, identity, schemaVersion, hasExplicitScope, storage, userId]);

  // Listen for cross-tab storage updates on the same draft key
  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    const onStorage = (e: StorageEvent) => {
      if (e.key !== draftKey) return;
      if (!e.newValue) {
        revisionRef.current = null;
        return;
      }
      try {
        const parsed = JSON.parse(e.newValue) as DraftEnvelope<T>;
        const myTab = getBrowserTabId();
        if (
          parsed &&
          parsed.tabId !== myTab &&
          (revisionRef.current === null || parsed.revision > revisionRef.current)
        ) {
          setConflictDraft(parsed);
          setStatus("conflict");
        }
      } catch {
        // Ignore malformed storage event
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [draftKey, enabled]);

  const performWrite = useCallback(
    (forceOverwrite = false) => {
      if (!enabled) return;
      if (userId === "anon" && !hasExplicitScope) return;

      setStatus("saving");
      const res = writeStoredDraft<T>(identity, dataRef.current, {
        schemaVersion,
        ttlMs,
        expectedRevision: revisionRef.current,
        forceOverwrite,
        activeKeys: ACTIVE_DRAFT_KEYS,
        storage,
      });

      if (res.ok) {
        revisionRef.current = res.envelope.revision;
        setLastSavedAt(res.envelope.updatedAt);
        setErrorReason(null);
        setConflictDraft(null);
        setStatus("saved");
      } else if (res.error === "conflict" && res.remoteEnvelope) {
        setConflictDraft(res.remoteEnvelope);
        setStatus("conflict");
      } else {
        setErrorReason(res.error);
        setStatus("error");
      }
    },
    [enabled, identity, schemaVersion, hasExplicitScope, storage, ttlMs, userId],
  );

  const flushNow = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (!enabled || !isDirty || pendingDraftRef.current || conflictRef.current) {
      return;
    }
    performWrite(false);
  }, [enabled, isDirty, performWrite]);

  // Debounced auto-save when form data changes
  const serialized = useMemo(() => {
    try {
      return JSON.stringify(data);
    } catch {
      return "";
    }
  }, [data]);

  useEffect(() => {
    if (!enabled || !isDirty) return;
    if (userId === "anon" && !hasExplicitScope) return;
    // Do NOT overwrite an unconfirmed pending draft or unresolved multi-tab conflict
    if (pendingDraft || conflictDraft) return;
    if (suppressNextSaveRef.current) {
      suppressNextSaveRef.current = false;
      return;
    }

    setStatus((prev) => (prev === "conflict" ? prev : "unsaved"));
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      performWrite(false);
    }, debounceMs);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [
    serialized,
    enabled,
    isDirty,
    pendingDraft,
    conflictDraft,
    debounceMs,
    performWrite,
    hasExplicitScope,
    userId,
  ]);

  // Flush safely on pagehide / visibilitychange (no deprecated unload blocking)
  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") flushNow();
    };
    const handlePageHide = () => flushNow();
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [enabled, flushNow]);

  const restoreDraft = useCallback(() => {
    const target = pendingDraftRef.current;
    if (!target) return;
    suppressNextSaveRef.current = true;
    revisionRef.current = target.revision;
    setPendingDraft(null);
    setLastSavedAt(target.updatedAt);
    setStatus("restored");
    onRestoreRef.current(target.data);
  }, []);

  const discardDraft = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    clearStoredDraft(identity, { storage });
    revisionRef.current = null;
    setPendingDraft(null);
    setConflictDraft(null);
    setLastSavedAt(null);
    setExpiredAt(null);
    setStatus("idle");
  }, [identity, storage]);

  const startNew = useCallback(() => {
    discardDraft();
  }, [discardDraft]);

  const clearDraftOnSuccess = useCallback(() => {
    discardDraft();
  }, [discardDraft]);

  const resolveConflictKeepMine = useCallback(() => {
    setConflictDraft(null);
    performWrite(true);
  }, [performWrite]);

  const resolveConflictLoadLatest = useCallback(() => {
    const remote = conflictRef.current;
    if (!remote) return;
    suppressNextSaveRef.current = true;
    revisionRef.current = remote.revision;
    setConflictDraft(null);
    setLastSavedAt(remote.updatedAt);
    setStatus("restored");
    onRestoreRef.current(remote.data);
  }, []);

  const dismissExpiredNotice = useCallback(() => {
    setExpiredAt(null);
    setStatus("idle");
  }, []);

  return {
    draftKey,
    status,
    lastSavedAt,
    pendingDraft,
    conflictDraft,
    expiredAt,
    errorReason,
    restoreDraft,
    discardDraft,
    startNew,
    clearDraftOnSuccess,
    flushNow,
    resolveConflictKeepMine,
    resolveConflictLoadLatest,
    dismissExpiredNotice,
  };
}

export const useRestoreDraft = useAutoSaveDraft;
export function useDraftStatus<T>(ctrl: AutoSaveDraftController<T>) {
  return {
    status: ctrl.status,
    lastSavedAt: ctrl.lastSavedAt,
    hasPendingDraft: Boolean(ctrl.pendingDraft),
    hasConflict: Boolean(ctrl.conflictDraft),
    errorReason: ctrl.errorReason,
  };
}
