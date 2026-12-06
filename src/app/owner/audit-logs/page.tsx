import type { Metadata } from "next";
import { FiActivity } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import ActivityLogsView from "@/components/activity/ActivityLogsView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getSelectedBranchId } from "@/lib/serverBranch";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Audit Logs" };

export default async function OwnerAuditLogsPage() {
  const { t } = await getT();
  const meRes = await $SERVICE_REPOSITORY.Auth.me();
  const branchId = meRes.ok
    ? await getSelectedBranchId("owner", meRes.data.data.branches)
    : "";
  const res = await $SERVICE_REPOSITORY.ActivityLogs.getActivityLogs({
    page: 1,
    limit: 25,
    branchId: branchId || undefined,
  });

  return (
    <div>
      <PageHeader
        icon={<FiActivity className="size-5" />}
        title={t("audit.title")}
        // subtitle={t("audit.subtitle")}
      />
      {!res.ok ? (
        <div className="p-6">
          <ApiError error={res.error} />
        </div>
      ) : (
        <ActivityLogsView initial={res.data.data} isOwner={true} />
      )}
    </div>
  );
}
