import type { Metadata } from "next";
import { FiMessageCircle } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import AdminWhatsappOverviewView from "@/components/admin/AdminWhatsappOverviewView";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "WhatsApp Integrations Overview" };

export default async function AdminWhatsappOverviewPage() {
  const { t } = await getT();
  return (
    <div>
      <PageHeader
        icon={<FiMessageCircle className="size-4" />}
        title={t("nav.adminWhatsapp")}
      />
      <AdminWhatsappOverviewView />
    </div>
  );
}
