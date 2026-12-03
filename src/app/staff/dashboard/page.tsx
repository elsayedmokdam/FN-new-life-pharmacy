import type { Metadata } from "next";
import { FiHome } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import StaffDashboardView from "@/components/dashboard/StaffDashboardView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getSelectedBranchId } from "@/lib/serverBranch";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Staff Dashboard" };

export default async function StaffDashboardPage() {
  const { t } = await getT();
  const meRes = await $SERVICE_REPOSITORY.Auth.me();
  const branchId = meRes.ok
    ? await getSelectedBranchId("staff", meRes.data.data.branches)
    : "";
  const res = await $SERVICE_REPOSITORY.Dashboard.getStaffDashboard({
    branchId: branchId || undefined,
  });

  return (
    <div>
      <PageHeader
        icon={<FiHome className="size-5" />}
        title={t("nav.dashboard")}
        // subtitle={t("app.cashOnlyBadge")}
      />
      {!res.ok ? (
        <div className="p-6">
          <ApiError error={res.error} />
        </div>
      ) : (
        <StaffDashboardView data={res.data.data} />
      )}
    </div>
  );
}
