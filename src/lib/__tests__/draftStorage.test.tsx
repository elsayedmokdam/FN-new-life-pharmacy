import "@testing-library/jest-dom/vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { en } from "@/i18n/dictionaries";

vi.mock("@/hooks/useCacheScope", () => ({
  useCacheScope: () => ({
    userId: "user-1",
    ownerId: "tenant-1",
    role: "owner",
    branchId: "branch-a",
    userScope: "user-1:tenant-1:owner",
    queryScope: "user-1:owner|tenant-1|branch-a",
  }),
}));
import {
  buildDraftKey,
  cleanupExpiredDrafts,
  clearDraft,
  getDraft,
  listDrafts,
  saveDraft,
  stripSensitiveFields,
} from "@/lib/draftStorage";
import { useAutoSaveDraft } from "@/hooks/useAutoSaveDraft";
import DraftRecoveryBanner from "@/components/shared/draft/DraftRecoveryBanner";
import DraftStatusBadge from "@/components/shared/draft/DraftStatusBadge";

function makeMemoryStorage(opts: { quotaFail?: boolean } = {}): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      if (opts.quotaFail) {
        const err = new Error("QuotaExceededError");
        err.name = "QuotaExceededError";
        throw err;
      }
      map.set(k, v);
    },
  };
}

function DraftFormHarness({
  storage,
  userId = "user-1",
  ownerId = "tenant-1",
  branchId = "branch-a",
  draftId = "new",
  debounceMs = 50,
}: {
  storage: Storage;
  userId?: string;
  ownerId?: string;
  branchId?: string;
  draftId?: string;
  debounceMs?: number;
}) {
  const [name, setName] = useState("");
  const [qty, setQty] = useState(0);
  const [flag, setFlag] = useState(false);

  const draft = useAutoSaveDraft({
    formType: "purchase_invoice",
    draftId,
    branchId,
    data: { name, qty, flag, nullableNote: null as string | null },
    isDirty: name.length > 0 || qty > 0,
    debounceMs,
    storage,
    scopeOverride: { ownerId, userId },
    onRestore: (saved) => {
      setName(saved.name);
      setQty(saved.qty);
      setFlag(saved.flag);
    },
  });

  return (
    <div>
      <DraftRecoveryBanner draft={draft} />
      <DraftStatusBadge status={draft.status} />
      <input
        data-testid="draft-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <button
        type="button"
        data-testid="confirm-backend-success"
        onClick={() => draft.clearDraftOnSuccess()}
      >
        Confirm Success
      </button>
    </div>
  );
}

describe("Module 2 — Smart Auto-Save Draft Persistence & Isolation", () => {
  beforeEach(() => {
    vi.useRealTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("isolates drafts strictly by tenant (ownerId), userId, branchId, formType, and draftId", () => {
    const storage = makeMemoryStorage();

    saveDraft(
      {
        ownerId: "tenant-A",
        userId: "user-1",
        branchId: "branch-1",
        formType: "pos_sale",
        draftId: "active",
      },
      { cart: [{ id: "m1", qty: 2 }] },
      { storage },
    );

    // Different user in same tenant CANNOT see user-1's draft
    expect(
      getDraft(
        {
          ownerId: "tenant-A",
          userId: "user-2",
          branchId: "branch-1",
          formType: "pos_sale",
          draftId: "active",
        },
        { storage },
      ).status,
    ).toBe("not_found");

    // Different tenant CANNOT see tenant-A's draft
    expect(
      getDraft(
        {
          ownerId: "tenant-B",
          userId: "user-1",
          branchId: "branch-1",
          formType: "pos_sale",
          draftId: "active",
        },
        { storage },
      ).status,
    ).toBe("not_found");

    // Different branch CANNOT see branch-1's draft
    expect(
      getDraft(
        {
          ownerId: "tenant-A",
          userId: "user-1",
          branchId: "branch-2",
          formType: "pos_sale",
          draftId: "active",
        },
        { storage },
      ).status,
    ).toBe("not_found");

    // Same scope reads cleanly and listDrafts scopes strictly to owner+user
    const listA = listDrafts({ ownerId: "tenant-A", userId: "user-1" }, { storage });
    const listB = listDrafts({ ownerId: "tenant-A", userId: "user-2" }, { storage });
    expect(listA).toHaveLength(1);
    expect(listB).toHaveLength(0);
  });

  it("strips passwords, tokens, and prescription images while preserving false, 0, empty string, and null", () => {
    const cleaned = stripSensitiveFields({
      supplierName: "",
      quantity: 0,
      applyCredit: false,
      optionalNote: null,
      password: "SuperSecretPassword!",
      approverPassword: "OwnerPassword123",
      accessToken: "jwt-secret-token",
      prescriptionImage: "data:image/jpeg;base64,...",
      nested: { confirmPassword: "nope", discountPct: 0, active: false },
    });

    expect(cleaned).toEqual({
      supplierName: "",
      quantity: 0,
      applyCredit: false,
      optionalNote: null,
      nested: { discountPct: 0, active: false },
    });
  });

  it("handles schema versioning + migration, expiration cleanup, quota errors, and unavailable storage", () => {
    const storage = makeMemoryStorage();
    const id = {
      ownerId: "t1",
      userId: "u1",
      branchId: "b1",
      formType: "purchase_invoice",
      draftId: "new",
    };

    // Save v1 draft and migrate to v2 on read
    saveDraft(id, { oldField: "Panadol" }, { schemaVersion: 1, storage });
    const migrated = getDraft<{ medicineName: string }>(id, {
      expectedVersion: 2,
      migrate: (old, ver) =>
        ver === 1 ? { medicineName: (old as { oldField: string }).oldField } : null,
      storage,
    });
    expect(migrated.status).toBe("found");
    if (migrated.status === "found") {
      expect(migrated.envelope.data.medicineName).toBe("Panadol");
    }

    // Expired draft detection & safe cleanup respecting activeKeys
    const now = Date.now();
    saveDraft(id, { x: 1 }, { ttlMs: 1000, now, storage });
    const activeSet = new Set([buildDraftKey(id)]);
    expect(cleanupExpiredDrafts({ now: now + 5000, activeKeys: activeSet, storage })).toBe(0);
    expect(cleanupExpiredDrafts({ now: now + 5000, storage })).toBe(1);

    // Expired notice on read
    saveDraft(id, { x: 2 }, { ttlMs: 500, now, storage });
    expect(getDraft(id, { now: now + 1000, storage }).status).toBe("expired");

    // QuotaExceededError handled gracefully
    const quotaStorage = makeMemoryStorage({ quotaFail: true });
    const qRes = saveDraft(id, { big: "data" }, { storage: quotaStorage });
    expect(qRes.ok).toBe(false);
    if (!qRes.ok) expect(qRes.error).toBe("quota_exceeded");

    // Unavailable storage (private mode / null) handled gracefully
    expect(saveDraft(id, { x: 1 }, { storage: null }).ok).toBe(false);
    expect(getDraft(id, { storage: null }).status).toBe("unavailable");
  });

  it("detects multi-tab revision conflicts without silently overwriting newer edits", () => {
    const storage = makeMemoryStorage();
    const id = {
      ownerId: "t1",
      userId: "u1",
      branchId: "b1",
      formType: "pos_sale",
      draftId: "active",
    };

    const r1 = saveDraft(id, { total: 100 }, { tabId: "tab-A", expectedRevision: null, storage });
    expect(r1.ok).toBe(true);

    // Tab B saves revision 2
    const r2 = saveDraft(id, { total: 250 }, { tabId: "tab-B", expectedRevision: 1, storage });
    expect(r2.ok).toBe(true);

    // Tab A still expects revision 1 -> conflict detected!
    const r3 = saveDraft(id, { total: 150 }, { tabId: "tab-A", expectedRevision: 1, storage });
    expect(r3.ok).toBe(false);
    if (!r3.ok) {
      expect(r3.error).toBe("conflict");
      expect(r3.remoteEnvelope?.data).toEqual({ total: 250 });
    }
  });

  it("debounces auto-save, prompts on remount/refresh without auto-overwriting, restores on click, and clears ONLY on confirmed success", async () => {
    vi.useFakeTimers();
    const storage = makeMemoryStorage();

    const { unmount } = render(
      <LocaleProvider locale="en" dict={en}>
        <DraftFormHarness storage={storage} debounceMs={100} />
      </LocaleProvider>,
    );

    fireEvent.change(screen.getByTestId("draft-name"), {
      target: { value: "Augmentin 1g" },
    });

    // Before debounce finishes -> unsaved, NOT yet persisted
    expect(screen.getByTestId("draft-status-badge")).toHaveAttribute(
      "data-draft-status",
      "unsaved",
    );

    act(() => {
      vi.advanceTimersByTime(120);
    });

    // After debounce -> actually persisted and marked saved
    expect(screen.getByTestId("draft-status-badge")).toHaveAttribute(
      "data-draft-status",
      "saved",
    );

    // Simulate navigation away / page refresh (unmount + remount)
    unmount();

    render(
      <LocaleProvider locale="en" dict={en}>
        <DraftFormHarness storage={storage} debounceMs={100} />
      </LocaleProvider>,
    );

    // Recovery banner appears; input is NOT silently overwritten before user clicks Restore
    expect(screen.getByTestId("draft-recovery-banner")).toBeInTheDocument();
    expect(screen.getByTestId("draft-name")).toHaveValue("");

    // User clicks Restore Draft
    fireEvent.click(screen.getByTestId("draft-restore-btn"));
    expect(screen.getByTestId("draft-name")).toHaveValue("Augmentin 1g");
    expect(screen.getByTestId("draft-status-badge")).toHaveAttribute(
      "data-draft-status",
      "restored",
    );

    // Confirm backend success -> clears persisted draft
    fireEvent.click(screen.getByTestId("confirm-backend-success"));
    expect(
      getDraft(
        {
          ownerId: "tenant-1",
          userId: "user-1",
          branchId: "branch-a",
          formType: "purchase_invoice",
          draftId: "new",
        },
        { storage },
      ).status,
    ).toBe("not_found");

    // Clean up sanity check
    expect(
      clearDraft(
        { ownerId: "tenant-1", userId: "user-1", formType: "purchase_invoice" },
        { storage },
      ),
    ).toBe(true);
  });
});
