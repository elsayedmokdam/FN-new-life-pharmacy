import type { Metadata } from "next";
import { FiPackage } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import MedicinesView from "@/components/medicines/MedicinesView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Global Medicine Catalog" };

export default async function AdminMedicinesPage() {
  const { t } = await getT();
  const res = await $SERVICE_REPOSITORY.Medicines.getMedicines({
    page: 1,
    limit: 25,
    status: "active",
  });

  return (
    <div>
      <PageHeader
        icon={<FiPackage className="size-5" />}
        title={t("medicine.title")}
      />
      {!res.ok ? (
        <div className="p-6">
          <ApiError error={res.error} />
        </div>
      ) : (
        <MedicinesView initial={res.data.data} role="super_admin" />
      )}
    </div>
  );
}
