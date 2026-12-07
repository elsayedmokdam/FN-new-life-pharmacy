import type { Metadata } from "next";
import { FiMessageCircle } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import OwnerWhatsappIntegrationView from "@/components/whatsapp/OwnerWhatsappIntegrationView";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "WhatsApp Business Integration" };

export default async function OwnerWhatsappIntegrationPage() {
  const { t } = await getT();
  return (
    <div>
      <PageHeader
        icon={<FiMessageCircle className="size-4" />}
        title={t("nav.whatsappIntegration")}
      />
      <OwnerWhatsappIntegrationView />
    </div>
  );
}
