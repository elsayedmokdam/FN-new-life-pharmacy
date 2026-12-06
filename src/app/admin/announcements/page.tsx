import type { Metadata } from "next";
import { FiVolume2 } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import AdminAnnouncementsView from "@/components/admin/AdminAnnouncementsView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Announcements" };

export default async function AdminAnnouncementsPage() {
  const { t } = await getT();
  const [res, plansRes] = await Promise.all([
    $SERVICE_REPOSITORY.Announcements.listAdmin({ page: 1, limit: 50 }),
    $SERVICE_REPOSITORY.Subscriptions.getPlans(),
  ]);

  return (
    <div>
      <PageHeader
        icon={<FiVolume2 className="size-5" />}
        title={t("nav.announcements")}
      />
      <AdminAnnouncementsView
        initial={res.ok ? res.data.data.data : []}
        plans={plansRes.ok ? plansRes.data.data : []}
      />
    </div>
  );
}
