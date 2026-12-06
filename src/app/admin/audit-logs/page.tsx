import type { Metadata } from "next";
import { FiActivity } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import ActivityLogsView from "@/components/activity/ActivityLogsView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Audit Logs" };

export default async function AdminAuditLogsPage() {
  const { t } = await getT();
  const res = await $SERVICE_REPOSITORY.ActivityLogs.getActivityLogs({
    page: 1,
    limit: 25,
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
        <ActivityLogsView initial={res.data.data} isOwner={false} />
      )}
    </div>
  );
}
