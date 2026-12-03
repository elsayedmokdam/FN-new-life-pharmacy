import type { Metadata } from "next";
import { FiHome } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import OwnerDashboardView from "@/components/dashboard/OwnerDashboardView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getSelectedBranchId } from "@/lib/serverBranch";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Owner Dashboard" };

export default async function OwnerDashboardPage() {
  const { t } = await getT();
  const meRes = await $SERVICE_REPOSITORY.Auth.me();
  const branchId = meRes.ok
    ? await getSelectedBranchId("owner", meRes.data.data.branches)
    : "";
  const res = await $SERVICE_REPOSITORY.Dashboard.getOwnerDashboard({
    period: "this_month",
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
        <OwnerDashboardView initial={res.data.data} />
      )}
    </div>
  );
}
