import type { Metadata } from "next";
import { FiTruck } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import SuppliersView from "@/components/suppliers/SuppliersView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Suppliers" };

export default async function SuppliersPage() {
  const { t } = await getT();
  const res = await $SERVICE_REPOSITORY.Suppliers.getSuppliers({
    page: 1,
    limit: 25,
  });

  return (
    <div>
      <PageHeader
        icon={<FiTruck className="size-5" />}
        title={t("supplier.title")}
      />
      {!res.ok ? (
        <div className="p-6">
          <ApiError error={res.error} />
        </div>
      ) : (
        <SuppliersView initial={res.data.data} />
      )}
    </div>
  );
}
