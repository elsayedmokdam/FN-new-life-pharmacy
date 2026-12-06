import type { Metadata } from "next";
import { FiClipboard } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import AdminServiceRequestsView from "@/components/admin/AdminServiceRequestsView";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Service Requests" };

export default async function AdminServiceRequestsPage() {
  const { t } = await getT();
  return (
    <div>
      <PageHeader
        icon={<FiClipboard className="size-4" />}
        title={t("nav.serviceRequests")}
      />
      <AdminServiceRequestsView />
    </div>
  );
}
