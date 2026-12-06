import type { Metadata } from "next";
import { FiLifeBuoy } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import OwnerSupportView from "@/components/support/OwnerSupportView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Help & Support" };

export default async function OwnerSupportPage() {
  const { t } = await getT();
  const [articlesRes, ticketsRes, fbRes] = await Promise.all([
    $SERVICE_REPOSITORY.Support.listHelpArticles(),
    $SERVICE_REPOSITORY.Support.listMyTickets({ page: 1, limit: 30 }),
    $SERVICE_REPOSITORY.Feedback.listMy({ page: 1, limit: 30 }),
  ]);

  return (
    <div>
      <PageHeader
        icon={<FiLifeBuoy className="size-5" />}
        title={t("nav.helpSupport")}
      />
      <OwnerSupportView
        initialArticles={articlesRes.ok ? articlesRes.data.data.data : []}
        initialTickets={ticketsRes.ok ? ticketsRes.data.data.data : []}
        initialFeedback={fbRes.ok ? fbRes.data.data.data : []}
      />
    </div>
  );
}
