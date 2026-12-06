"use client";

/**
 * Application-Wide Smart Auto-Save Draft Persistence Service.
 *
 * Security & Isolation Guarantees:
 * - Strictly namespaced by tenant/ownerId, userId, branchId, formType, and draftId:
 *   `newlife:draft:v1:{ownerId}:{userId}:{branchId}:{formType}:{draftId}`
 * - Recursively strips sensitive fields (passwords, tokens, secrets, OTPs, raw prescription images)
 *   before writing anything to browser storage.
 * - Preserves explicit false, 0, empty string, and null values verbatim.
 * - Supports schema versioning + migrations, configurable TTL (default 7 days),
 *   multi-tab revision conflict detection, quota recovery, and private-mode fallback.
 */

export const DRAFT_KEY_PREFIX = "newlife:draft:v1:";
export const DEFAULT_DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const SENSITIVE_KEY_PATTERN =
  /password|secret|token|authorization|cookie|otp|prescriptionimage|imagebase64|rawimage|bloburl|creditcard|cvv/i;

export interface DraftIdentity {
  ownerId: string;
  userId: string;
  branchId?: string | null;
  formType: string;
  draftId?: string;
}

export interface DraftEnvelope<T = unknown> {
  key: string;
  schemaVersion: number;
  ownerId: string;
  userId: string;
  branchId: string;
  formType: string;
  draftId: string;
  tabId: string;
  revision: number;
  createdAt: number;
  updatedAt: number;
  expiresAt: number;
  data: T;
}

export type SaveDraftResult<T = unknown> =
  | { ok: true; envelope: DraftEnvelope<T> }
  | {
      ok: false;
      error: "storage_unavailable" | "quota_exceeded" | "conflict" | "unknown";
      remoteEnvelope?: DraftEnvelope<T>;
    };

export type GetDraftResult<T = unknown> =
  | { status: "found"; envelope: DraftEnvelope<T> }
  | { status: "not_found" }
  | { status: "expired"; expiredAt: number }
  | { status: "unavailable" };

let cachedTabId: string | null = null;

export function getBrowserTabId(): string {
  if (cachedTabId) return cachedTabId;
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      const existing = window.sessionStorage.getItem("newlife:tabId");
      if (existing) {
        cachedTabId = existing;
        return existing;
      }
      const generated =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      window.sessionStorage.setItem("newlife:tabId", generated);
      cachedTabId = generated;
      return generated;
    }
  } catch {
    // Private browsing or blocked sessionStorage
  }
  cachedTabId = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return cachedTabId;
}

function sanitizeSegment(raw: string | null | undefined, fallback: string): string {
  const s = String(raw ?? "").trim();
  if (!s) return fallback;
  return s.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export function buildDraftKey(identity: DraftIdentity): string {
  const owner = sanitizeSegment(identity.ownerId, "global");
  const user = sanitizeSegment(identity.userId, "anon");
  const branch = sanitizeSegment(identity.branchId, "all");
  const form = sanitizeSegment(identity.formType, "form");
  const draft = sanitizeSegment(identity.draftId, "new");
  return `${DRAFT_KEY_PREFIX}${owner}:${user}:${branch}:${form}:${draft}`;
}

/**
 * Recursively strips sensitive keys and non-serializable browser objects (File, Blob)
 * while faithfully preserving explicit `false`, `0`, `""`, and `null`.
 */
export function stripSensitiveFields<T>(input: T): T {
  if (input === null || input === undefined) return input;
  if (
    typeof input === "boolean" ||
    typeof input === "number" ||
    typeof input === "string"
  ) {
    return input;
  }
  if (typeof File !== "undefined" && input instanceof File) {
    return undefined as unknown as T;
  }
  if (typeof Blob !== "undefined" && input instanceof Blob) {
    return undefined as unknown as T;
  }
  if (Array.isArray(input)) {
    return input
      .map((item) => stripSensitiveFields(item))
      .filter((item) => item !== undefined) as unknown as T;
  }
  if (typeof input === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) continue;
      if (typeof v === "function") continue;
      const cleaned = stripSensitiveFields(v);
      if (cleaned !== undefined) {
        out[k] = cleaned;
      }
    }
    return out as T;
  }
  return input;
}

function getStorage(customStorage?: Storage | null): Storage | null {
  if (customStorage !== undefined) return customStorage;
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function cleanupExpiredDrafts({
  now = Date.now(),
  activeKeys,
  storage: customStorage,
}: {
  now?: number;
  activeKeys?: Set<string>;
  storage?: Storage | null;
} = {}): number {
  const storage = getStorage(customStorage);
  if (!storage) return 0;

  let removed = 0;
  try {
    const keysToCheck: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const k = storage.key(i);
      if (k && k.startsWith(DRAFT_KEY_PREFIX)) keysToCheck.push(k);
    }

    for (const key of keysToCheck) {
      if (activeKeys?.has(key)) continue;
      try {
        const raw = storage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as Partial<DraftEnvelope>;
        if (typeof parsed.expiresAt === "number" && parsed.expiresAt <= now) {
          storage.removeItem(key);
          removed += 1;
        }
      } catch {
        // Corrupt draft entry — safely prune
        storage.removeItem(key);
        removed += 1;
      }
    }
  } catch {
    // Ignore storage iteration errors
  }
  return removed;
}

export function getDraft<T = unknown>(
  identity: DraftIdentity,
  options: {
    now?: number;
    expectedVersion?: number;
    migrate?: (oldData: unknown, oldVersion: number) => T | null;
    storage?: Storage | null;
  } = {},
): GetDraftResult<T> {
  const storage = getStorage(options.storage);
  if (!storage) return { status: "unavailable" };

  const key = buildDraftKey(identity);
  const now = options.now ?? Date.now();

  try {
    const raw = storage.getItem(key);
    if (!raw) return { status: "not_found" };

    const parsed = JSON.parse(raw) as DraftEnvelope<T>;
    if (!parsed || typeof parsed !== "object" || !("data" in parsed)) {
      storage.removeItem(key);
      return { status: "not_found" };
    }

    // Double-check strict tenant & user isolation on parsed payload
    if (
      parsed.ownerId !== sanitizeSegment(identity.ownerId, "global") ||
      parsed.userId !== sanitizeSegment(identity.userId, "anon")
    ) {
      return { status: "not_found" };
    }

    if (typeof parsed.expiresAt === "number" && parsed.expiresAt <= now) {
      storage.removeItem(key);
      return { status: "expired", expiredAt: parsed.expiresAt };
    }

    const expectedVersion = options.expectedVersion ?? 1;
    if (parsed.schemaVersion !== expectedVersion) {
      if (options.migrate) {
        const migrated = options.migrate(parsed.data, parsed.schemaVersion);
        if (migrated === null) {
          storage.removeItem(key);
          return { status: "not_found" };
        }
        return {
          status: "found",
          envelope: {
            ...parsed,
            schemaVersion: expectedVersion,
            data: migrated,
          },
        };
      }
      // Incompatible schema version without migrator: do not corrupt UI
      return { status: "not_found" };
    }

    return { status: "found", envelope: parsed };
  } catch {
    return { status: "unavailable" };
  }
}

export function saveDraft<T = unknown>(
  identity: DraftIdentity,
  data: T,
  options: {
    schemaVersion?: number;
    ttlMs?: number;
    now?: number;
    tabId?: string;
    expectedRevision?: number | null;
    forceOverwrite?: boolean;
    activeKeys?: Set<string>;
    storage?: Storage | null;
  } = {},
): SaveDraftResult<T> {
  const storage = getStorage(options.storage);
  if (!storage) return { ok: false, error: "storage_unavailable" };

  const key = buildDraftKey(identity);
  const now = options.now ?? Date.now();
  const ttlMs = options.ttlMs ?? DEFAULT_DRAFT_TTL_MS;
  const tabId = options.tabId ?? getBrowserTabId();
  const schemaVersion = options.schemaVersion ?? 1;

  let existing: DraftEnvelope<T> | null = null;
  try {
    const raw = storage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as DraftEnvelope<T>;
      if (
        parsed &&
        typeof parsed.revision === "number" &&
        parsed.expiresAt > now
      ) {
        existing = parsed;
      }
    }
  } catch {
    existing = null;
  }

  // Multi-tab conflict detection: do NOT silently overwrite newer changes from another tab
  if (
    !options.forceOverwrite &&
    existing &&
    existing.tabId !== tabId &&
    options.expectedRevision !== undefined &&
    options.expectedRevision !== null &&
    existing.revision > options.expectedRevision
  ) {
    return { ok: false, error: "conflict", remoteEnvelope: existing };
  }

  const sanitizedData = stripSensitiveFields(data);
  const nextRevision = (existing?.revision ?? 0) + 1;
  const envelope: DraftEnvelope<T> = {
    key,
    schemaVersion,
    ownerId: sanitizeSegment(identity.ownerId, "global"),
    userId: sanitizeSegment(identity.userId, "anon"),
    branchId: sanitizeSegment(identity.branchId, "all"),
    formType: sanitizeSegment(identity.formType, "form"),
    draftId: sanitizeSegment(identity.draftId, "new"),
    tabId,
    revision: nextRevision,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    expiresAt: now + ttlMs,
    data: sanitizedData,
  };

  const payload = JSON.stringify(envelope);

  const attemptWrite = () => {
    storage.setItem(key, payload);
  };

  try {
    attemptWrite();
    return { ok: true, envelope };
  } catch (err) {
    const isQuota =
      err instanceof Error &&
      (err.name === "QuotaExceededError" ||
        err.message.toLowerCase().includes("quota"));
    if (isQuota) {
      cleanupExpiredDrafts({
        now,
        activeKeys: options.activeKeys,
        storage,
      });
      try {
        attemptWrite();
        return { ok: true, envelope };
      } catch {
        return { ok: false, error: "quota_exceeded" };
      }
    }
    return { ok: false, error: "unknown" };
  }
}

export function clearDraft(
  identity: DraftIdentity,
  options: { storage?: Storage | null } = {},
): boolean {
  const storage = getStorage(options.storage);
  if (!storage) return false;
  try {
    storage.removeItem(buildDraftKey(identity));
    return true;
  } catch {
    return false;
  }
}

export function listDrafts(
  scope: { ownerId: string; userId: string; formType?: string; branchId?: string },
  options: { now?: number; storage?: Storage | null } = {},
): DraftEnvelope[] {
  const storage = getStorage(options.storage);
  if (!storage) return [];

  const now = options.now ?? Date.now();
  const ownerSeg = sanitizeSegment(scope.ownerId, "global");
  const userSeg = sanitizeSegment(scope.userId, "anon");
  const prefix = `${DRAFT_KEY_PREFIX}${ownerSeg}:${userSeg}:`;

  const results: DraftEnvelope[] = [];
  try {
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (!key || !key.startsWith(prefix)) continue;
      const raw = storage.getItem(key);
      if (!raw) continue;
      try {
        const env = JSON.parse(raw) as DraftEnvelope;
        if (!env || env.expiresAt <= now) continue;
        if (scope.branchId && env.branchId !== sanitizeSegment(scope.branchId, "all")) {
          continue;
        }
        if (scope.formType && env.formType !== sanitizeSegment(scope.formType, "form")) {
          continue;
        }
        results.push(env);
      } catch {
        // Ignore malformed item
      }
    }
  } catch {
    return [];
  }

  return results.sort((a, b) => b.updatedAt - a.updatedAt);
}
