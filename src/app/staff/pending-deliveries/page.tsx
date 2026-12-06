import type { Metadata } from "next";
import { FiTruck } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import PendingDeliveryInvoicesPageClient from "@/components/delivery/PendingDeliveryInvoicesPageClient";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getSelectedBranchId } from "@/lib/serverBranch";
import { getT } from "@/i18n/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pending Delivery Invoices" };

export default async function StaffPendingDeliveriesPage() {
  const { t } = await getT();
  const meRes = await $SERVICE_REPOSITORY.Auth.me();
  const branchId = meRes.ok
    ? await getSelectedBranchId("staff", meRes.data.data.branches)
    : "";

  const res = await $SERVICE_REPOSITORY.Delivery.listPendingDeliveries({
    page: 1,
    limit: 25,
    branchId: branchId || undefined,
  });

  return (
    <div>
      <PageHeader
        icon={<FiTruck className="size-5" />}
        title={t("delivery.pendingPageTitle")}
        // subtitle={t("delivery.pendingPageSubtitle")}
      />
      {!res.ok ? (
        <div className="p-6">
          <ApiError error={res.error} />
        </div>
      ) : (
        <PendingDeliveryInvoicesPageClient
          initialData={res.data.data}
          initialBranchId={branchId}
        />
      )}
    </div>
  );
}
