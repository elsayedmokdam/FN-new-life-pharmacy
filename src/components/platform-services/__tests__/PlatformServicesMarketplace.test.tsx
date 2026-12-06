import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ServiceCard from "../ServiceCard";
import PublicServicesShowcase from "../PublicServicesShowcase";
import OwnerMyServiceRequestsView from "../OwnerMyServiceRequestsView";
import type {
  OwnerServiceRequest,
  PlatformServiceItem,
} from "@/services/types/platformService_interface";

vi.mock("@/i18n/LocaleProvider", () => ({
  useT: () => ({
    locale: "en",
    dir: "ltr",
    t: (key: string, params?: Record<string, string | number>) => {
      if (key === "services.pricingStartingFromValue") {
        return `Starting from ${params?.price ?? ""}`;
      }
      if (key === "services.showAllCount") {
        return `Show All (${params?.count ?? 0})`;
      }
      return key;
    },
  }),
}));

const mockGetPublicServices = vi.fn();
const mockCreatePublicLead = vi.fn();
const mockGetOwnerRequests = vi.fn();

vi.mock("@/services/actions/platformServices.action", () => ({
  getPublicServicesAction: (...args: unknown[]) => mockGetPublicServices(...args),
  createPublicServiceLeadAction: (...args: unknown[]) =>
    mockCreatePublicLead(...args),
  getOwnerServiceRequestsAction: (...args: unknown[]) =>
    mockGetOwnerRequests(...args),
  getOwnerServiceRequestByIdAction: vi.fn(),
  cancelOwnerServiceRequestAction: vi.fn(),
  submitOwnerServiceAdditionalInfoAction: vi.fn(),
}));

vi.mock("@/redux/store/hooks", () => ({
  useAppSelector: (selector: (s: { ui: { privacy: boolean; currency: string } }) => unknown) =>
    selector({ ui: { privacy: false, currency: "EGP" } }),
  useAppDispatch: () => vi.fn(),
}));

vi.mock("@/services/utils/helpers/alerts", () => ({
  notify: {
    success: vi.fn(),
    error: vi.fn(),
    apiError: vi.fn(),
  },
}));

const sampleService: PlatformServiceItem = {
  _id: "65f000000000000000000010",
  slug: "cctv-installation",
  nameEn: "Security Camera Installation",
  nameAr: "تركيب كاميرات مراقبة",
  shortDescriptionEn: "Complete HD CCTV setup for pharmacy branches",
  shortDescriptionAr: "تركيب كاميرات مراقبة عالية الدقة لفروع الصيدلية",
  category: "installation_maintenance",
  pricingMode: "starting_from",
  priceMinor: 350000,
  minPriceMinor: null,
  maxPriceMinor: null,
  currency: "EGP",
  estimatedDeliveryEn: "2-3 business days",
  estimatedDeliveryAr: "2-3 أيام عمل",
  imageFileId: null,
  displayPlacements: ["owner_services_page", "owner_login_page"],
  allowQuantity: true,
  isFeatured: true,
  sortOrder: 1,
};

describe("Platform Services Marketplace UI", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders ServiceCard with localized name, pricing mode label, and actions", () => {
    const onRequest = vi.fn();
    const onViewDetails = vi.fn();

    render(
      <ServiceCard
        service={sampleService}
        onRequest={onRequest}
        onViewDetails={onViewDetails}
      />,
    );

    expect(screen.getByText("Security Camera Installation")).toBeTruthy();
    expect(screen.getByText(/Starting from/i)).toBeTruthy();
    expect(screen.getByText("2-3 business days")).toBeTruthy();

    fireEvent.click(screen.getByText("services.requestServiceBtn"));
    expect(onRequest).toHaveBeenCalledWith(sampleService);
  });

  it("renders PublicServicesShowcase on login page and submits a public lead safely", async () => {
    mockGetPublicServices.mockResolvedValue({
      ok: true,
      data: { data: [sampleService] },
    });
    mockCreatePublicLead.mockResolvedValue({
      ok: true,
      data: {
        data: {
          _id: "lead-1",
          requestNumber: "SRV-2026-00099",
          status: "new_request",
        },
      },
    });

    render(<PublicServicesShowcase />);

    await waitFor(() => {
      expect(screen.getByTestId("public-services-showcase")).toBeTruthy();
    });
    expect(screen.getByText("Security Camera Installation")).toBeTruthy();

    fireEvent.click(screen.getByText("services.requestServiceBtn"));

    fireEvent.change(
      screen.getByPlaceholderText("services.leadContactNamePlaceholder"),
      { target: { value: "Dr. Ahmed" } },
    );
    fireEvent.change(screen.getByPlaceholderText("+20 100 000 0000"), {
      target: { value: "+201001112233" },
    });
    fireEvent.change(
      screen.getByPlaceholderText("services.leadPharmacyNamePlaceholder"),
      { target: { value: "Hope Pharmacy" } },
    );
    fireEvent.change(
      screen.getByPlaceholderText("services.leadLocationPlaceholder"),
      { target: { value: "Cairo - Maadi" } },
    );

    fireEvent.click(screen.getByText("services.submitRequestBtn"));

    await waitFor(() => {
      expect(mockCreatePublicLead).toHaveBeenCalledTimes(1);
    });
    expect(mockCreatePublicLead).toHaveBeenCalledWith(
      expect.objectContaining({
        contactName: "Dr. Ahmed",
        phone: "+201001112233",
        pharmacyName: "Hope Pharmacy",
        location: "Cairo - Maadi",
        website: "",
      }),
    );

    await waitFor(() => {
      expect(screen.getByText("SRV-2026-00099")).toBeTruthy();
    });
  });

  it("renders OwnerMyServiceRequestsView with owner-visible requests and zero internal notes", async () => {
    const ownerReq: OwnerServiceRequest = {
      _id: "req-1",
      requestNumber: "SRV-2026-00042",
      source: "authenticated_owner",
      ownerNameSnapshot: "Dr. Mona",
      pharmacyNameSnapshot: "New Life Pharmacy",
      branchId: null,
      items: [
        {
          serviceId: sampleService._id,
          quantity: 1,
          serviceSnapshot: {
            nameEn: sampleService.nameEn,
            nameAr: sampleService.nameAr,
            shortDescriptionEn: sampleService.shortDescriptionEn,
            shortDescriptionAr: sampleService.shortDescriptionAr,
            category: sampleService.category,
            pricingMode: sampleService.pricingMode,
            priceMinor: sampleService.priceMinor,
            minPriceMinor: null,
            maxPriceMinor: null,
            currency: "EGP",
          },
        },
      ],
      attachmentFileIds: [],
      status: "quotation_sent",
      canCancel: true,
      quotedPriceMinor: 420000,
      quotationNotes: "Includes 4 cameras + DVR",
      quotationSharedAt: "2026-12-06T12:00:00.000Z",
      finalAgreedPriceMinor: null,
      needsOwnerInfo: false,
      activities: [
        {
          action: "quotation_shared",
          message: "Quotation shared with pharmacy owner",
          actorName: "Platform Team",
          createdAt: "2026-12-06T12:00:00.000Z",
        },
      ],
      createdAt: "2026-12-06T10:00:00.000Z",
      updatedAt: "2026-12-06T12:00:00.000Z",
    };

    mockGetOwnerRequests.mockResolvedValue({
      ok: true,
      data: {
        data: {
          count: 1,
          data: [ownerReq],
          meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
        },
      },
    });

    render(<OwnerMyServiceRequestsView />);

    await waitFor(() => {
      expect(screen.getByText("SRV-2026-00042")).toBeTruthy();
    });
    expect(screen.getByText("Security Camera Installation")).toBeTruthy();
    expect(screen.queryByText(/Internal Notes/i)).toBeNull();
  });
});
