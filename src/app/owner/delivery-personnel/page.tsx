import type { Metadata } from "next";
import { FiTruck } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import DeliveryPersonnelView from "@/components/delivery/DeliveryPersonnelView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Delivery Personnel" };

export default async function DeliveryPersonnelPage() {
  const { t } = await getT();
  const [res, staffRes, branchesRes] = await Promise.all([
    $SERVICE_REPOSITORY.Delivery.listPersonnel({ page: 1, limit: 25 }),
    $SERVICE_REPOSITORY.Staff.getStaffList({ page: 1, limit: 100 }),
    $SERVICE_REPOSITORY.Branches.getBranches({ page: 1, limit: 100 }),
  ]);

  return (
    <div>
      <PageHeader
        icon={<FiTruck className="size-5" />}
        title={t("delivery.personnelTitle")}
        // subtitle={t("delivery.personnelSubtitle")}
      />
      {!res.ok ? (
        <div className="p-6">
          <ApiError error={res.error} />
        </div>
      ) : (
        <DeliveryPersonnelView
          initial={res.data.data}
          staffList={staffRes.ok ? staffRes.data.data.data : []}
          branches={branchesRes.ok ? branchesRes.data.data.data : []}
        />
      )}
    </div>
  );
}
