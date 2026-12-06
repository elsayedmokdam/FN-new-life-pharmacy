import type { Metadata } from "next";
import { FiMessageSquare } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import AdminFeedbackView from "@/components/admin/AdminFeedbackView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Owner Feedback" };

export default async function AdminFeedbackPage() {
  const { t } = await getT();
  const res = await $SERVICE_REPOSITORY.Feedback.listAdmin({
    page: 1,
    limit: 50,
  });

  return (
    <div>
      <PageHeader
        icon={<FiMessageSquare className="size-5" />}
        title={t("nav.feedback")}
      />
      <AdminFeedbackView initial={res.ok ? res.data.data.data : []} />
    </div>
  );
}
