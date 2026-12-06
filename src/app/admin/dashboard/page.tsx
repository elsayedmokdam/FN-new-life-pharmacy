import type { Metadata } from "next";
import { FiHome } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import AdminDashboardView from "@/components/admin/AdminDashboardView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Admin Dashboard" };

export default async function AdminDashboardPage() {
  const { t } = await getT();
  const [res, analyticsRes] = await Promise.all([
    $SERVICE_REPOSITORY.Dashboard.getAdminDashboard(),
    $SERVICE_REPOSITORY.Dashboard.getAdminAnalytics(),
  ]);

  return (
    <div>
      <PageHeader
        icon={<FiHome className="size-5" />}
        title={t("nav.dashboard")}
        // subtitle={t("app.subtitle")}
      />
      {!res.ok ? (
        <div className="p-6">
          <ApiError error={res.error} />
        </div>
      ) : (
        <AdminDashboardView
          data={res.data.data}
          analytics={analyticsRes.ok ? analyticsRes.data.data : null}
        />
      )}
    </div>
  );
}
