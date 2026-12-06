import type { Metadata } from "next";
import { FiClipboard } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import OwnerMyServiceRequestsView from "@/components/platform-services/OwnerMyServiceRequestsView";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "My Service Requests" };

export default async function OwnerServiceRequestsPage() {
  const { t } = await getT();
  return (
    <div>
      <PageHeader
        icon={<FiClipboard className="size-4" />}
        title={t("nav.myServiceRequests")}
      />
      <OwnerMyServiceRequestsView />
    </div>
  );
}
