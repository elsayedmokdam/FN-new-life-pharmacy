import type { Metadata } from "next";
import { FiMapPin } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import BranchesView from "@/components/branches/BranchesView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Branches" };

export default async function BranchesPage() {
  const { t } = await getT();
  const [meRes, branchesRes] = await Promise.all([
    $SERVICE_REPOSITORY.Auth.me(),
    $SERVICE_REPOSITORY.Branches.getBranches({ limit: 100 }),
  ]);

  const canCompare = Boolean(
    meRes.ok && meRes.data.data.subscription?.features?.multiBranchAnalytics,
  );
  const cmpRes = canCompare
    ? await $SERVICE_REPOSITORY.Branches.compareBranches({
        period: "this_month",
      })
    : null;

  return (
    <div>
      <PageHeader
        icon={<FiMapPin className="size-5" />}
        title={t("branch.title")}
      />
      {!branchesRes.ok ? (
        <div className="p-6">
          <ApiError error={branchesRes.error} />
        </div>
      ) : (
        <BranchesView
          initialBranches={branchesRes.data.data.data}
          comparison={cmpRes && cmpRes.ok ? cmpRes.data.data.branches : []}
          canCompare={canCompare}
        />
      )}
    </div>
  );
}
