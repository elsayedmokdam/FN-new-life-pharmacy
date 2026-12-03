import type { Metadata } from "next";
import { FiBell } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import NotificationsView from "@/components/notifications/NotificationsView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const { t } = await getT();
  const res = await $SERVICE_REPOSITORY.Notifications.getNotifications({
    page: 1,
    limit: 20,
  });

  return (
    <div>
      <PageHeader
        icon={<FiBell className="size-5" />}
        title={t("notification.title")}
      />
      {!res.ok ? (
        <div className="p-6">
          <ApiError error={res.error} />
        </div>
      ) : (
        <NotificationsView initial={res.data.data} />
      )}
    </div>
  );
}
