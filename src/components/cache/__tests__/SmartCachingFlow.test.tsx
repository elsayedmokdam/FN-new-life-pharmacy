import "@testing-library/jest-dom/vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { en } from "@/i18n/dictionaries";
import uiReducer from "@/redux/store/slices/uiSlice";
import userReducer, { setProfile } from "@/redux/store/slices/userSlice";
import NetworkStatusProvider from "@/components/network/NetworkStatusProvider";
import CacheSessionSync from "@/components/cache/CacheSessionSync";
import CachedDataNotice from "@/components/cache/CachedDataNotice";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import { usePreservedState } from "@/hooks/usePreservedState";
import { queryCache } from "@/lib/queryCache";
import { pageStateCache } from "@/lib/pageStateCache";
import { networkMonitor, type NetworkSnapshot } from "@/lib/networkMonitor";
import type { PublicUser, StaffPermissions } from "@/services/types/auth_interface";

const BASE_PERMS: StaffPermissions = {
  canApplyDiscounts: false,
  canProcessReturns: true,
  maxDiscountBps: 0,
  canApprovePurchases: false,
  canRecordDrawerExpenses: false,
  canPerformStockAdjustments: false,
};

const makeUser = (
  userId: string,
  role: "owner" | "staff" = "owner",
  permissions?: StaffPermissions,
): PublicUser => ({
  _id: userId,
  ownerId: "tenant-1",
  fullName: "Test Pharmacist",
  email: `${userId}@test.com`,
  role,
  status: "active",
  permissions,
});

const createStore = (
  userId = "user-1",
  role: "owner" | "staff" = "owner",
  branchId = "branch-1",
) =>
  configureStore({
    reducer: { ui: uiReducer, user: userReducer },
    preloadedState: {
      ui: {
        privacy: false,
        unreadNotifications: 0,
        selectedBranchId: branchId,
        currency: "EGP",
      },
      user: {
        profile: makeUser(userId, role, BASE_PERMS),
        branches: [
          {
            _id: branchId,
            name: "Main Branch",
            address: "Cairo",
            phone: "+201000000000",
            status: "active" as const,
          },
        ],
        subscription: null,
      },
    },
  });

function CachedListHarness({
  fetcher,
  staleTimeMs = 60_000,
}: {
  fetcher: () => Promise<{ ok: true; data: { items: string[] } }>;
  staleTimeMs?: number;
}) {
  const [search, setSearch] = usePreservedState("harness:search", "");
  const [page, setPage] = usePreservedState("harness:page", 1);
  const query = useCachedQuery<{ items: string[] }>({
    domain: "harness:list",
    params: { search, page },
    tags: ["medicines"],
    staleTimeMs,
    fetcher,
  });

  return (
    <div>
      <input
        aria-label="search"
        value={search}
        onChange={(e) => {
          setPage(1);
          setSearch(e.target.value);
        }}
      />
      <button type="button" onClick={() => setPage((p) => p + 1)}>
        Next Page
      </button>
      <div data-testid="page-num">{page}</div>
      <CachedDataNotice
        isOfflineData={query.isOfflineData}
        isRefreshing={query.isRefreshing}
      />
      <div data-testid="items">{query.data?.items.join(",") ?? "loading"}</div>
    </div>
  );
}

describe("Smart Caching UI Flows — Navigation, Drafts, Session Sync & Offline Recovery", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("restores search & pagination and skips duplicate API call when navigating away and returning", async () => {
    const store = createStore();
    const fetcher = vi.fn().mockResolvedValue({
      ok: true as const,
      data: { items: ["Panadol Extra"] },
    });

    const { unmount } = render(
      <Provider store={store}>
        <LocaleProvider locale="en" dict={en}>
          <CachedListHarness fetcher={fetcher} />
        </LocaleProvider>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("items")).toHaveTextContent("Panadol Extra");
    });
    expect(fetcher).toHaveBeenCalledTimes(1);

    // User types search filter & advances page
    fireEvent.change(screen.getByLabelText("search"), {
      target: { value: "pan" },
    });
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));

    fireEvent.click(screen.getByText("Next Page"));
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(3));
    expect(screen.getByTestId("page-num")).toHaveTextContent("2");

    // Simulate navigating away (unmount) and coming back (remount)
    unmount();

    render(
      <Provider store={store}>
        <LocaleProvider locale="en" dict={en}>
          <CachedListHarness fetcher={fetcher} />
        </LocaleProvider>
      </Provider>,
    );

    // Search filter, pagination, and cached items restore immediately with 0 extra fetches!
    expect(screen.getByLabelText("search")).toHaveValue("pan");
    expect(screen.getByTestId("page-num")).toHaveTextContent("2");
    expect(screen.getByTestId("items")).toHaveTextContent("Panadol Extra");
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it("purges all cached data and preserved drafts immediately on logout or user/permission change", () => {
    const store = createStore("user-A", "owner");

    render(
      <Provider store={store}>
        <CacheSessionSync />
      </Provider>,
    );

    queryCache.set("tenant-1:user-A:branch-1::medicines:list::{}", ["Med A"], {
      tags: ["medicines"],
      staleTimeMs: 60_000,
    });
    pageStateCache.set("tenant-1:user-A", "pos:cart", [{ medicineId: "m1" }]);
    expect(queryCache.getStats().size).toBe(1);
    expect(pageStateCache.size()).toBe(1);

    // Logout -> immediate purge
    act(() => {
      store.dispatch(setProfile(null));
    });
    expect(queryCache.getStats().size).toBe(0);
    expect(pageStateCache.size()).toBe(0);

    // Sign in as staff user, populate cache, then change permissions -> purge
    act(() => {
      store.dispatch(
        setProfile(makeUser("user-A", "staff", { ...BASE_PERMS, canApplyDiscounts: false })),
      );
    });
    queryCache.set("tenant-1:user-A:branch-1::sales:list::{}", ["S1"], {
      tags: ["sales"],
      staleTimeMs: 60_000,
    });
    expect(queryCache.getStats().size).toBe(1);

    act(() => {
      store.dispatch(
        setProfile(makeUser("user-A", "staff", { ...BASE_PERMS, canApplyDiscounts: true })),
      );
    });
    expect(queryCache.getStats().size).toBe(0);
  });

  it("serves valid cached data with an offline notice and revalidates mounted stale views on recovery", async () => {
    const store = createStore();
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce({ ok: true as const, data: { items: ["Initial"] } })
      .mockResolvedValueOnce({ ok: true as const, data: { items: ["Refreshed"] } });

    let currentSnap: NetworkSnapshot = {
      status: "online",
      hasHadIncident: false,
      incidentId: 0,
      checking: false,
      lastLatencyMs: 25,
      lastCheckedAt: Date.now(),
    };
    const statusListeners = new Set<(s: NetworkSnapshot) => void>();
    const recoverCallbacks = new Set<(incidentId: number) => void>();

    vi.spyOn(networkMonitor, "start").mockImplementation(() => () => {});
    vi.spyOn(networkMonitor, "getSnapshot").mockImplementation(() => currentSnap);
    vi.spyOn(networkMonitor, "subscribe").mockImplementation((cb) => {
      statusListeners.add(cb);
      return () => statusListeners.delete(cb);
    });
    vi.spyOn(networkMonitor, "onRecover").mockImplementation((cb) => {
      recoverCallbacks.add(cb);
      return () => recoverCallbacks.delete(cb);
    });

    render(
      <Provider store={store}>
        <LocaleProvider locale="en" dict={en}>
          <NetworkStatusProvider>
            <CachedListHarness fetcher={fetcher} staleTimeMs={0} />
          </NetworkStatusProvider>
        </LocaleProvider>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("items")).toHaveTextContent("Initial");
    });
    expect(fetcher).toHaveBeenCalledTimes(1);

    // Go offline -> cached data remains visible WITH explicit offline outdated notice
    act(() => {
      currentSnap = { ...currentSnap, status: "offline", hasHadIncident: true, incidentId: 1 };
      for (const cb of statusListeners) cb(currentSnap);
    });

    expect(screen.getByTestId("offline-cached-notice")).toBeInTheDocument();
    expect(screen.getByTestId("items")).toHaveTextContent("Initial");

    // Come back online -> recovery revalidates ONLY mounted stale view
    await act(async () => {
      currentSnap = { ...currentSnap, status: "online" };
      for (const cb of statusListeners) cb(currentSnap);
      for (const cb of recoverCallbacks) cb(1);
    });

    await waitFor(() => {
      expect(screen.getByTestId("items")).toHaveTextContent("Refreshed");
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId("offline-cached-notice")).not.toBeInTheDocument();
  });

  it("always revalidates staleTimeMs: 0 financial views on remount", async () => {
    const store = createStore();
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce({ ok: true as const, data: { items: ["1500.00"] } })
      .mockResolvedValueOnce({ ok: true as const, data: { items: ["1650.00"] } });

    const { unmount } = render(
      <Provider store={store}>
        <LocaleProvider locale="en" dict={en}>
          <CachedListHarness fetcher={fetcher} staleTimeMs={0} />
        </LocaleProvider>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("items")).toHaveTextContent("1500.00");
    });
    expect(fetcher).toHaveBeenCalledTimes(1);

    // Navigate away and return -> staleTimeMs: 0 ALWAYS revalidates live!
    unmount();

    render(
      <Provider store={store}>
        <LocaleProvider locale="en" dict={en}>
          <CachedListHarness fetcher={fetcher} staleTimeMs={0} />
        </LocaleProvider>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("items")).toHaveTextContent("1650.00");
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
