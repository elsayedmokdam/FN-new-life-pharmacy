import type { Metadata } from "next";
import { FiFileText } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import SalesView from "@/components/sales/SalesView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getSelectedBranchId } from "@/lib/serverBranch";
import { firstError } from "@/services/utils/helpers/firstError";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Sales & Returns" };

export default async function StaffSalesPage() {
  const { t } = await getT();
  const meRes = await $SERVICE_REPOSITORY.Auth.me();
  const branchId = meRes.ok
    ? await getSelectedBranchId("staff", meRes.data.data.branches)
    : "";
  const [salesRes, returnsRes] = await Promise.all([
    $SERVICE_REPOSITORY.Sales.getSales({
      page: 1,
      limit: 25,
      branchId: branchId || undefined,
    }),
    $SERVICE_REPOSITORY.Sales.getSalesReturns({
      page: 1,
      limit: 25,
      branchId: branchId || undefined,
    }),
  ]);
  const err = firstError(salesRes, returnsRes);

  return (
    <div>
      <PageHeader
        icon={<FiFileText className="size-5" />}
        title={t("sales.title")}
        // subtitle={t("app.cashOnlyBadge")}
      />
      {err ? (
        <div className="p-6">
          <ApiError error={err} />
        </div>
      ) : (
        <SalesView
          initialSales={
            salesRes.ok
              ? salesRes.data.data
              : { count: 0, data: [], meta: { page: 1, limit: 25, total: 0, totalPages: 1 } }
          }
          initialReturns={
            returnsRes.ok
              ? returnsRes.data.data
              : { count: 0, data: [], meta: { page: 1, limit: 25, total: 0, totalPages: 1 } }
          }
        />
      )}
    </div>
  );
}
