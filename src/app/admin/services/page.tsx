import type { Metadata } from "next";
import { FiBriefcase } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import AdminPlatformServicesView from "@/components/admin/AdminPlatformServicesView";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Platform Services" };

export default async function AdminPlatformServicesPage() {
  const { t } = await getT();
  return (
    <div>
      <PageHeader
        icon={<FiBriefcase className="size-4" />}
        title={t("nav.platformServices")}
      />
      <AdminPlatformServicesView />
    </div>
  );
}
