import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import OwnerWhatsappIntegrationView from "../OwnerWhatsappIntegrationView";
import AdminWhatsappOverviewView from "@/components/admin/AdminWhatsappOverviewView";

vi.mock("@/i18n/LocaleProvider", () => ({
  useT: () => ({
    locale: "en",
    dir: "ltr",
    t: (key: string) => key,
  }),
}));

const mockGetConnection = vi.fn();
const mockStartEmbedded = vi.fn();
const mockCompleteEmbedded = vi.fn();
const mockDisconnect = vi.fn();
const mockAdminOverview = vi.fn();
const mockLaunchSdk = vi.fn();

vi.mock("@/services/actions/whatsapp.action", () => ({
  getTenantWhatsappConnectionAction: (...args: unknown[]) =>
    mockGetConnection(...args),
  startEmbeddedSignupAction: (...args: unknown[]) => mockStartEmbedded(...args),
  completeEmbeddedSignupAction: (...args: unknown[]) =>
    mockCompleteEmbedded(...args),
  verifyTenantWhatsappConnectionAction: vi.fn(),
  disconnectTenantWhatsappAction: (...args: unknown[]) => mockDisconnect(...args),
  updateTenantWhatsappTemplatesAction: vi.fn(),
  fetchMetaWhatsappTemplatesAction: vi.fn(),
  listTenantWhatsappMessagesAction: vi.fn(),
  sendTenantWhatsappTestAction: vi.fn(),
  getAdminWhatsappOverviewAction: (...args: unknown[]) =>
    mockAdminOverview(...args),
}));

vi.mock("@/lib/metaEmbeddedSignup", () => ({
  launchMetaEmbeddedSignup: (...args: unknown[]) => mockLaunchSdk(...args),
}));

vi.mock("@/services/utils/helpers/alerts", () => ({
  confirmDialog: vi.fn().mockResolvedValue(true),
  notify: {
    success: vi.fn(),
    error: vi.fn(),
    apiError: vi.fn(),
  },
}));

describe("Multi-Tenant WhatsApp Integration UI", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("allows Pharmacy Owner to connect via Meta Embedded Signup without ever handling access tokens in the browser", async () => {
    mockGetConnection
      .mockResolvedValueOnce({
        ok: true,
        data: {
          data: {
            integration: {
              connected: false,
              provider: "meta",
              connectionStatus: "disconnected",
              wabaId: null,
              phoneNumberId: null,
              displayPhoneNumber: "",
              verifiedName: "",
              qualityRating: "",
              webhookSubscribed: false,
              connectedAt: null,
              disconnectedAt: null,
              lastVerifiedAt: null,
              tokenExpiresAt: null,
              lastError: "",
              lastErrorCode: "",
              lastErrorAt: null,
              templates: [],
            },
            embeddedSignup: {
              configured: true,
              appId: "meta_app_123",
              configId: "cfg_456",
              graphApiVersion: "v21.0",
              missingConfig: [],
            },
            deliveryStats: { sent: 0, delivered: 0, read: 0, failed: 0, total: 0 },
          },
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        data: {
          data: {
            integration: {
              connected: true,
              provider: "meta",
              connectionStatus: "connected",
              wabaId: "waba_pharmacy_1",
              phoneNumberId: "111000111",
              displayPhoneNumber: "+20 100 111 1111",
              verifiedName: "Al-Shifa Pharmacy",
              qualityRating: "GREEN",
              webhookSubscribed: true,
              connectedAt: "2026-12-07T10:00:00.000Z",
              disconnectedAt: null,
              lastVerifiedAt: "2026-12-07T10:00:00.000Z",
              tokenExpiresAt: null,
              lastError: "",
              lastErrorCode: "",
              lastErrorAt: null,
              templates: [],
            },
            embeddedSignup: {
              configured: true,
              appId: "meta_app_123",
              configId: "cfg_456",
              graphApiVersion: "v21.0",
              missingConfig: [],
            },
            deliveryStats: { sent: 3, delivered: 2, read: 1, failed: 0, total: 3 },
          },
        },
      });

    mockStartEmbedded.mockResolvedValue({
      ok: true,
      data: {
        data: {
          configured: true,
          appId: "meta_app_123",
          configId: "cfg_456",
          graphApiVersion: "v21.0",
          state: "csrf_state_token_xyz_1234567890",
          missingConfig: [],
        },
      },
    });
    mockLaunchSdk.mockResolvedValue({
      code: "meta_oauth_code_abc",
      wabaId: "waba_pharmacy_1",
      phoneNumberId: "111000111",
    });
    mockCompleteEmbedded.mockResolvedValue({
      ok: true,
      data: {
        data: {
          connected: true,
          connectionStatus: "connected",
          displayPhoneNumber: "+20 100 111 1111",
          verifiedName: "Al-Shifa Pharmacy",
        },
      },
    });

    render(<OwnerWhatsappIntegrationView />);

    await waitFor(() => {
      expect(screen.getByText("whatsapp.connectBtn")).toBeTruthy();
    });

    fireEvent.click(screen.getByText("whatsapp.connectBtn"));

    await waitFor(() => {
      expect(mockCompleteEmbedded).toHaveBeenCalledWith({
        code: "meta_oauth_code_abc",
        state: "csrf_state_token_xyz_1234567890",
        wabaId: "waba_pharmacy_1",
        phoneNumberId: "111000111",
      });
    });

    await waitFor(() => {
      expect(screen.getByText("+20 100 111 1111")).toBeTruthy();
      expect(screen.getByText("Al-Shifa Pharmacy")).toBeTruthy();
    });
  });

  it("renders Super Admin read-only WhatsApp Integrations overview without exposing tokens or send controls", async () => {
    mockAdminOverview.mockResolvedValue({
      ok: true,
      data: {
        data: {
          summary: {
            totalOwners: 5,
            connectedPharmacies: 3,
            disconnectedPharmacies: 1,
            failedIntegrations: 1,
            expiredTokens: 1,
            messageStats: { sent: 20, delivered: 18, read: 12, failed: 2, total: 20 },
            embeddedSignupConfigured: true,
          },
          items: [
            {
              _id: "wa_1",
              tenantId: "owner_1",
              connected: true,
              provider: "meta",
              connectionStatus: "connected",
              wabaId: "waba_1",
              phoneNumberId: "111000111",
              displayPhoneNumber: "+20 100 111 1111",
              verifiedName: "Al-Noor Pharmacy",
              qualityRating: "GREEN",
              webhookSubscribed: true,
              connectedAt: "2026-12-07T09:00:00.000Z",
              disconnectedAt: null,
              lastVerifiedAt: null,
              tokenExpiresAt: null,
              lastError: "",
              lastErrorCode: "",
              lastErrorAt: null,
              templates: [],
              ownerName: "Dr. Tarek",
              ownerEmail: "tarek@pharmacy.eg",
              pharmacyName: "Al-Noor Pharmacy",
              deliveryStats: { sent: 10, delivered: 9, read: 6, failed: 1, total: 10 },
            },
          ],
          meta: { page: 1, limit: 25, total: 1, totalPages: 1 },
        },
      },
    });

    render(<AdminWhatsappOverviewView />);

    await waitFor(() => {
      expect(screen.getAllByText("Al-Noor Pharmacy").length).toBeGreaterThan(0);
    });
    expect(screen.getByText("+20 100 111 1111")).toBeTruthy();
    expect(screen.queryByText("whatsapp.sendTestBtn")).toBeNull();
  });

  it("enforces single-flight Embedded Signup and surfaces actionable OAuth 36008 diagnostics without passing redirectUri", async () => {
    mockGetConnection.mockResolvedValue({
      ok: true,
      data: {
        data: {
          integration: {
            connected: false,
            provider: "meta",
            connectionStatus: "disconnected",
            wabaId: null,
            phoneNumberId: null,
            displayPhoneNumber: "",
            verifiedName: "",
            qualityRating: "",
            webhookSubscribed: false,
            connectedAt: null,
            disconnectedAt: null,
            lastVerifiedAt: null,
            tokenExpiresAt: null,
            lastError: "",
            lastErrorCode: "",
            lastErrorAt: null,
            templates: [],
          },
          embeddedSignup: {
            configured: true,
            appId: "meta_app_123",
            configId: "cfg_456",
            graphApiVersion: "v27.0",
            missingConfig: [],
          },
          deliveryStats: { sent: 0, delivered: 0, read: 0, failed: 0, total: 0 },
        },
      },
    });

    mockStartEmbedded.mockResolvedValue({
      ok: true,
      data: {
        data: {
          configured: true,
          appId: "meta_app_123",
          configId: "cfg_456",
          graphApiVersion: "v27.0",
          state: "csrf_state_token_single_flight_12345",
          missingConfig: [],
        },
      },
    });
    mockLaunchSdk.mockResolvedValue({
      code: "single_use_meta_code",
      wabaId: "waba_1",
      phoneNumberId: "phone_1",
    });
    mockCompleteEmbedded.mockResolvedValue({
      ok: false,
      error: {
        status: 400,
        kind: "validation",
        message: "Error validating verification code.",
        data: {
          issues: {
            oauth: "Verify System-user access token in Meta App Dashboard.",
          },
        },
      },
    });

    render(<OwnerWhatsappIntegrationView />);

    await waitFor(() => {
      const btn = screen.getByText("whatsapp.connectBtn").closest("button");
      expect(btn).toBeTruthy();
      expect(btn?.disabled).toBe(false);
    });

    const btn = screen.getByText("whatsapp.connectBtn");
    // Rapid double-click must only execute a single OAuth flow
    fireEvent.click(btn);
    fireEvent.click(btn);

    await waitFor(() => {
      expect(mockStartEmbedded).toHaveBeenCalledTimes(1);
      expect(mockCompleteEmbedded).toHaveBeenCalledTimes(1);
    });

    const sentPayload = mockCompleteEmbedded.mock.calls[0][0];
    expect("redirectUri" in sentPayload).toBe(false);
    expect(
      screen.getByText(/Verify System-user access token in Meta App Dashboard/i),
    ).toBeTruthy();
  });
});
