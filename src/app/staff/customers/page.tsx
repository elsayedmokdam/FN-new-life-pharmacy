import type { Metadata } from "next";
import { FiUsers } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import CustomersView from "@/components/customers/CustomersView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Customers" };

export default async function StaffCustomersPage() {
  const { t } = await getT();
  const res = await $SERVICE_REPOSITORY.Customers.getCustomers({
    page: 1,
    limit: 25,
  });

  return (
    <div>
      <PageHeader
        icon={<FiUsers className="size-5" />}
        title={t("customer.title")}
      />
      {!res.ok ? (
        <div className="p-6">
          <ApiError error={res.error} />
        </div>
      ) : (
        <CustomersView initial={res.data.data} />
      )}
    </div>
  );
}
