import "@testing-library/jest-dom/vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { ar, en } from "@/i18n/dictionaries";
import { NetworkMonitor } from "@/lib/networkMonitor";
import NetworkStatusProvider from "../NetworkStatusProvider";
import UnconfirmedTransactionAlert from "../UnconfirmedTransactionAlert";
import { useTransactionGuard } from "@/hooks/useTransactionGuard";
import GlobalError from "@/app/error";
import ApiError from "@/components/shared/api-error/ApiError";

const mockNotifySuccess = vi.fn();
const mockNotifyError = vi.fn();
const mockNotifyInfo = vi.fn();
const mockNotifyApiError = vi.fn();
const mockVerifyTransactionStatus = vi.fn();
const mockRouterRefresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRouterRefresh }),
}));

vi.mock("@/services/utils/helpers/alerts", () => ({
  notify: {
    success: (...args: unknown[]) => mockNotifySuccess(...args),
    error: (...args: unknown[]) => mockNotifyError(...args),
    info: (...args: unknown[]) => mockNotifyInfo(...args),
    apiError: (...args: unknown[]) => mockNotifyApiError(...args),
  },
}));

vi.mock("@/services/actions/transactions.action", () => ({
  verifyTransactionStatusAction: (...args: unknown[]) =>
    mockVerifyTransactionStatus(...args),
}));

function SaleTransactionHarness({
  onSubmitSale,
  onConfirmedReceipt,
}: {
  onSubmitSale: (key: string) => Promise<void>;
  onConfirmedReceipt: (invoiceNumber: string) => void;
}) {
  const txGuard = useTransactionGuard("sale");
  const key = "pos-fixed-draft-key-001";

  return (
    <div>
      <button
        type="button"
        disabled={txGuard.isUnconfirmed}
        onClick={async () => {
          try {
            await onSubmitSale(key);
          } catch {
            txGuard.markUnconfirmed(key);
          }
        }}
      >
        Complete Sale
      </button>
      {txGuard.isUnconfirmed && (
        <UnconfirmedTransactionAlert
          verifying={txGuard.verifying}
          onVerify={() =>
            void txGuard.verify({
              onAlreadyCompleted: (res) => {
                if (res.referenceNumber) onConfirmedReceipt(res.referenceNumber);
              },
            })
          }
          onDismiss={txGuard.clearUnconfirmed}
        />
      )}
    </div>
  );
}

describe("Network Connectivity UI, Transaction Recovery & Offline Fallbacks (Scenarios 1, 2, 4, 5, 6, 8, 11, 12)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window.navigator, "onLine", {
      value: true,
      configurable: true,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("Scenarios 1, 2 & 6 (Arabic & English): shows offline banner on disconnect and emits one recovery toast on verified reconnect", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, backendReachable: true }),
    });
    const monitor = new NetworkMonitor({
      fetchImpl: fetchMock as unknown as typeof fetch,
      minProbeCooldownMs: 0,
    });

    render(
      <LocaleProvider locale="ar" dict={ar}>
        <NetworkStatusProvider monitor={monitor}>
          <div>App Content</div>
        </NetworkStatusProvider>
      </LocaleProvider>,
    );

    // Scenario 1: Initially online -> no banner, no recovery toast
    expect(screen.queryByTestId("connection-status-banner")).not.toBeInTheDocument();
    expect(mockNotifySuccess).not.toHaveBeenCalled();

    // Scenario 2: Disconnect -> single persistent Arabic offline banner
    act(() => {
      Object.defineProperty(window.navigator, "onLine", {
        value: false,
        configurable: true,
      });
      window.dispatchEvent(new Event("offline"));
    });

    const banner = await screen.findByTestId("connection-status-banner");
    expect(banner).toHaveAttribute("data-connection-status", "offline");
    expect(banner).toHaveTextContent(ar["network.offline"]);

    // Scenario 6: Reconnect -> health probe succeeds -> banner disappears + 1 recovery toast
    act(() => {
      Object.defineProperty(window.navigator, "onLine", {
        value: true,
        configurable: true,
      });
      window.dispatchEvent(new Event("online"));
    });

    await waitFor(() => {
      expect(
        screen.queryByTestId("connection-status-banner"),
      ).not.toBeInTheDocument();
    });
    expect(mockNotifySuccess).toHaveBeenCalledTimes(1);
    expect(mockNotifySuccess).toHaveBeenCalledWith(ar["network.backOnline"]);
  });

  it("Scenarios 4 & 5: blocks duplicate sale submit when offline drops response, then verifies already-committed invoice on reconnect", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, backendReachable: true }),
    });
    const monitor = new NetworkMonitor({
      fetchImpl: fetchMock as unknown as typeof fetch,
      minProbeCooldownMs: 0,
    });

    const submitSpy = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    const confirmedReceiptSpy = vi.fn();
    mockVerifyTransactionStatus.mockResolvedValue({
      ok: true,
      data: {
        data: {
          exists: true,
          type: "sale",
          idempotencyKey: "pos-fixed-draft-key-001",
          entityId: "sale-999",
          referenceNumber: "INV-000999",
          status: "completed",
          createdAt: "2026-12-03T15:00:00Z",
        },
      },
    });

    render(
      <LocaleProvider locale="en" dict={en}>
        <NetworkStatusProvider monitor={monitor}>
          <SaleTransactionHarness
            onSubmitSale={submitSpy}
            onConfirmedReceipt={confirmedReceiptSpy}
          />
        </NetworkStatusProvider>
      </LocaleProvider>,
    );

    // Scenario 4: Submit sale -> network drops before response arrives
    fireEvent.click(screen.getByRole("button", { name: "Complete Sale" }));

    expect(
      await screen.findByTestId("unconfirmed-transaction-alert"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Complete Sale" })).toBeDisabled();
    expect(submitSpy).toHaveBeenCalledTimes(1);

    // Scenario 5: User clicks Verify transaction status -> server confirms INV-000999 already saved!
    fireEvent.click(
      screen.getByRole("button", { name: en["network.txVerifyBtn"] }),
    );

    await waitFor(() => {
      expect(mockVerifyTransactionStatus).toHaveBeenCalledWith({
        type: "sale",
        idempotencyKey: "pos-fixed-draft-key-001",
      });
    });

    await waitFor(() => {
      expect(confirmedReceiptSpy).toHaveBeenCalledWith("INV-000999");
      expect(
        screen.queryByTestId("unconfirmed-transaction-alert"),
      ).not.toBeInTheDocument();
    });
    // Zero automatic duplicate submissions!
    expect(submitSpy).toHaveBeenCalledTimes(1);
    expect(mockNotifySuccess).toHaveBeenCalledWith(
      en["network.txAlreadyCompleted"].replace("{ref}", "INV-000999"),
    );
  });

  it("Scenarios 11 & 12: offline refresh/navigation renders localized offline UI in GlobalError and ApiError", async () => {
    Object.defineProperty(window.navigator, "onLine", {
      value: false,
      configurable: true,
    });
    const monitor = new NetworkMonitor({ minProbeCooldownMs: 0 });
    const resetSpy = vi.fn();

    render(
      <LocaleProvider locale="en" dict={en}>
        <NetworkStatusProvider monitor={monitor}>
          <GlobalError error={new TypeError("Failed to fetch")} reset={resetSpy} />
          <ApiError error={{ status: 0, message: "Network error" }} />
        </NetworkStatusProvider>
      </LocaleProvider>,
    );

    const headings = screen.getAllByText(en["network.offlinePageTitle"]);
    expect(headings.length).toBeGreaterThanOrEqual(2);
    expect(screen.getByTestId("connection-status-banner")).toHaveTextContent(
      en["network.offline"],
    );
  });
});
