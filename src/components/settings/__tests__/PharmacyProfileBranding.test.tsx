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
import userReducer, {
  setPharmacyProfile,
  setProfile,
} from "@/redux/store/slices/userSlice";
import { usePharmacyBranding } from "@/hooks/usePharmacyBranding";
import DocumentTitleSync from "@/components/branding/DocumentTitleSync";
import CacheSessionSync from "@/components/cache/CacheSessionSync";
import PharmacyProfilePanel from "@/components/settings/PharmacyProfilePanel";
import type { PublicUser } from "@/services/types/auth_interface";
import type { PharmacyProfile } from "@/services/types/settings_interface";

const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh }),
  usePathname: () => "/owner/settings",
}));

const mockUpdateProfile = vi.fn();
const mockUploadLogo = vi.fn();
const mockDeleteLogo = vi.fn();

vi.mock("@/services/actions/settings.action", () => ({
  updatePharmacyProfileAction: (...args: unknown[]) =>
    mockUpdateProfile(...args),
  uploadPharmacyLogoAction: (...args: unknown[]) => mockUploadLogo(...args),
  deletePharmacyLogoAction: (...args: unknown[]) => mockDeleteLogo(...args),
}));

vi.mock("@/services/utils/helpers/alerts", () => ({
  notify: {
    success: vi.fn(),
    error: vi.fn(),
    apiError: vi.fn(),
  },
}));

const SAMPLE_BRANDING: PharmacyProfile = {
  displayName: "Al-Shifa Modern Pharmacy",
  businessName: "Al-Shifa Modern Pharmacy",
  commercialName: "Al-Shifa Medical Group",
  primaryPhone: "+201001234567",
  alternativePhone: null,
  businessEmail: "care@alshifa.com",
  address: "15 Tahrir St, Cairo",
  taxRegistrationNumber: "123-456-789",
  commercialRegistrationNumber: "CR-5566",
  website: "https://alshifa.com",
  socialLinks: { facebook: null, instagram: null, whatsapp: null },
  receiptHeader: "Welcome",
  receiptFooter: "Get well soon!",
  additionalNotes: null,
  currency: "EGP",
  timezone: "Africa/Cairo",
  logoFileId: "507f1f77bcf86cd799439011",
  logoUrl: "/api/files/507f1f77bcf86cd799439011?v=123",
  logoUpdatedAt: "2026-12-04T10:00:00.000Z",
};

const makeUser = (
  role: "owner" | "staff" | "super_admin",
  ownerId = "tenant-1",
): PublicUser => ({
  _id: `${role}-${ownerId}`,
  ownerId: role === "super_admin" ? null : ownerId,
  fullName: `Test ${role}`,
  email: `${role}@test.com`,
  role,
  status: "active",
});

const createStore = (
  profile: PublicUser | null,
  pharmacyProfile: PharmacyProfile | null,
) =>
  configureStore({
    reducer: { ui: uiReducer, user: userReducer },
    preloadedState: {
      ui: {
        privacy: false,
        unreadNotifications: 0,
        selectedBranchId: "branch-1",
        currency: "EGP",
      },
      user: {
        profile,
        branches: [
          {
            _id: "branch-1",
            name: "Maadi Branch",
            address: "9 Maadi St",
            phone: "+201009999999",
            status: "active" as const,
          },
        ],
        subscription: null,
        pharmacyProfile,
      },
    },
  });

function BrandingProbe() {
  const b = usePharmacyBranding();
  return (
    <div>
      <span data-testid="brand-name">{b.displayName}</span>
      <span data-testid="brand-logo">{b.logoUrl ?? "none"}</span>
      <span data-testid="brand-platform">{String(b.isPlatformContext)}</span>
      <span data-testid="brand-branch">{b.activeBranch?.name ?? "none"}</span>
    </div>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Pharmacy Profile & Dynamic Branding", () => {
  it("displays custom tenant branding for Owner & Staff, but keeps global New Life Pharmacy identity for Super Admin and guests", () => {
    // 1. Owner sees custom branding + active branch
    const ownerStore = createStore(makeUser("owner"), SAMPLE_BRANDING);
    const { unmount } = render(
      <Provider store={ownerStore}>
        <LocaleProvider locale="en" dict={en}>
          <BrandingProbe />
        </LocaleProvider>
      </Provider>,
    );
    expect(screen.getByTestId("brand-name")).toHaveTextContent(
      "Al-Shifa Modern Pharmacy",
    );
    expect(screen.getByTestId("brand-logo")).toHaveTextContent(
      "/api/files/507f1f77bcf86cd799439011?v=123",
    );
    expect(screen.getByTestId("brand-platform")).toHaveTextContent("false");
    expect(screen.getByTestId("brand-branch")).toHaveTextContent("Maadi Branch");
    unmount();

    // 2. Super Admin MUST NEVER inherit tenant custom branding even if stale state exists
    const adminStore = createStore(makeUser("super_admin"), SAMPLE_BRANDING);
    const adminView = render(
      <Provider store={adminStore}>
        <LocaleProvider locale="en" dict={en}>
          <DocumentTitleSync />
          <BrandingProbe />
        </LocaleProvider>
      </Provider>,
    );
    expect(screen.getByTestId("brand-name")).toHaveTextContent(en["app.name"]);
    expect(screen.getByTestId("brand-logo")).toHaveTextContent("none");
    expect(screen.getByTestId("brand-platform")).toHaveTextContent("true");
    expect(document.title).toContain(en["app.name"]);
    adminView.unmount();

    // 3. Unauthenticated guest sees global platform branding
    const guestStore = createStore(null, SAMPLE_BRANDING);
    render(
      <Provider store={guestStore}>
        <LocaleProvider locale="en" dict={en}>
          <BrandingProbe />
        </LocaleProvider>
      </Provider>,
    );
    expect(screen.getByTestId("brand-name")).toHaveTextContent(en["app.name"]);
    expect(screen.getByTestId("brand-platform")).toHaveTextContent("true");
  });

  it("updates Redux pharmacyProfile and browser document.title immediately when Owner saves profile without logout", async () => {
    const updatedProfile: PharmacyProfile = {
      ...SAMPLE_BRANDING,
      displayName: "El-Salam Care Pharmacy",
      businessName: "El-Salam Care Pharmacy",
    };
    mockUpdateProfile.mockResolvedValueOnce({
      ok: true,
      data: { data: updatedProfile },
    });

    const store = createStore(makeUser("owner"), SAMPLE_BRANDING);
    render(
      <Provider store={store}>
        <LocaleProvider locale="en" dict={en}>
          <DocumentTitleSync />
          <BrandingProbe />
          <PharmacyProfilePanel initialProfile={SAMPLE_BRANDING} canEdit />
        </LocaleProvider>
      </Provider>,
    );

    expect(document.title).toContain("Al-Shifa Modern Pharmacy");

    const nameInput = screen.getByLabelText(/Pharmacy Display Name/i);
    fireEvent.change(nameInput, {
      target: { value: "El-Salam Care Pharmacy" },
    });

    fireEvent.click(screen.getByRole("button", { name: en["common.save"] }));

    await waitFor(() => {
      expect(mockUpdateProfile).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId("brand-name")).toHaveTextContent(
        "El-Salam Care Pharmacy",
      );
      expect(document.title).toContain("El-Salam Care Pharmacy");
    });
  });

  it("enforces read-only mode for regular Staff without settings permission", () => {
    const store = createStore(makeUser("staff"), SAMPLE_BRANDING);
    render(
      <Provider store={store}>
        <LocaleProvider locale="en" dict={en}>
          <PharmacyProfilePanel
            initialProfile={SAMPLE_BRANDING}
            canEdit={false}
          />
        </LocaleProvider>
      </Provider>,
    );

    expect(
      screen.getByText(en["pharmacyProfile.readOnlyNotice"]),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Pharmacy Display Name/i)).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: en["common.save"] }),
    ).not.toBeInTheDocument();
  });

  it("rejects invalid non-PNG/JPEG logo uploads client-side before sending to backend", async () => {
    const store = createStore(makeUser("owner"), SAMPLE_BRANDING);
    render(
      <Provider store={store}>
        <LocaleProvider locale="en" dict={en}>
          <PharmacyProfilePanel initialProfile={SAMPLE_BRANDING} canEdit />
        </LocaleProvider>
      </Provider>,
    );

    const fileInput = screen.getByTestId("pharmacy-logo-input");
    const svgFile = new File(["<svg></svg>"], "evil.svg", {
      type: "image/svg+xml",
    });

    fireEvent.change(fileInput, { target: { files: [svgFile] } });

    await waitFor(() => {
      expect(
        screen.getByText(en["pharmacyProfile.logoFormatError"]),
      ).toBeInTheDocument();
    });
    expect(mockUploadLogo).not.toHaveBeenCalled();
  });

  it("clears cached pharmacyProfile on tenant switch or logout via CacheSessionSync", async () => {
    const store = createStore(makeUser("owner", "tenant-A"), SAMPLE_BRANDING);
    render(
      <Provider store={store}>
        <CacheSessionSync />
      </Provider>,
    );

    expect(store.getState().user.pharmacyProfile?.displayName).toBe(
      "Al-Shifa Modern Pharmacy",
    );

    // Simulate switching to a different tenant owner
    act(() => {
      store.dispatch(setProfile(makeUser("owner", "tenant-B")));
    });

    await waitFor(() => {
      expect(store.getState().user.pharmacyProfile).toBeNull();
    });

    // Re-hydrate then simulate logout
    act(() => {
      store.dispatch(setPharmacyProfile(SAMPLE_BRANDING));
    });
    expect(store.getState().user.pharmacyProfile).not.toBeNull();

    act(() => {
      store.dispatch(setProfile(null));
    });

    await waitFor(() => {
      expect(store.getState().user.pharmacyProfile).toBeNull();
    });
  });
});
