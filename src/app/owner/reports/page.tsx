import type { Metadata } from "next";
import { FiBarChart2 } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import ReportsView from "@/components/reports/ReportsView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getSelectedBranchId } from "@/lib/serverBranch";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Financial Reports" };

export default async function ReportsPage() {
  const { t, locale } = await getT();
  const meRes = await $SERVICE_REPOSITORY.Auth.me();
  const branchId = meRes.ok
    ? await getSelectedBranchId("owner", meRes.data.data.branches)
    : "";
  const res = await $SERVICE_REPOSITORY.Reports.getReport("profit", {
    period: "this_month",
    branchId: branchId || undefined,
    lang: locale,
  });

  return (
    <div>
      <PageHeader
        icon={<FiBarChart2 className="size-5" />}
        title={t("report.title")}
        // subtitle={t("app.cashOnlyBadge")}
      />
      {!res.ok ? (
        <div className="p-6">
          <ApiError error={res.error} />
        </div>
      ) : (
        <ReportsView initial={res.data.data} />
      )}
    </div>
  );
}
