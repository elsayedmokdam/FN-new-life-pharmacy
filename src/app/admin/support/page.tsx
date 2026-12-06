import type { Metadata } from "next";
import { FiLifeBuoy } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import AdminSupportView from "@/components/admin/AdminSupportView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Support Tickets" };

export default async function AdminSupportPage() {
  const { t } = await getT();
  const res = await $SERVICE_REPOSITORY.Support.listAdminTickets({
    page: 1,
    limit: 20,
  });

  return (
    <div>
      <PageHeader
        icon={<FiLifeBuoy className="size-5" />}
        title={t("nav.supportTickets")}
      />
      <AdminSupportView
        initial={
          res.ok
            ? res.data.data
            : {
                count: 0,
                data: [],
                meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
              }
        }
      />
    </div>
  );
}
