import type { Metadata } from "next";
import { FiShoppingBag } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import PurchasesView from "@/components/purchases/PurchasesView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getSelectedBranchId } from "@/lib/serverBranch";
import { firstError } from "@/services/utils/helpers/firstError";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Purchases & AI OCR" };

export default async function StaffPurchasesPage() {
  const { t } = await getT();
  const meRes = await $SERVICE_REPOSITORY.Auth.me();
  const branchId = meRes.ok
    ? await getSelectedBranchId("staff", meRes.data.data.branches)
    : "";
  const [purchasesRes, suppliersRes] = await Promise.all([
    $SERVICE_REPOSITORY.Purchases.getPurchases({
      page: 1,
      limit: 25,
      branchId: branchId || undefined,
    }),
    $SERVICE_REPOSITORY.Suppliers.getSuppliers({ limit: 200, status: "active" }),
  ]);
  const err = firstError(purchasesRes, suppliersRes);

  return (
    <div>
      <PageHeader
        icon={<FiShoppingBag className="size-5" />}
        title={t("purchase.title")}
      />
      {err ? (
        <div className="p-6">
          <ApiError error={err} />
        </div>
      ) : (
        <PurchasesView
          initial={
            purchasesRes.ok
              ? purchasesRes.data.data
              : { count: 0, data: [], meta: { page: 1, limit: 25, total: 0, totalPages: 1 } }
          }
          suppliers={suppliersRes.ok ? suppliersRes.data.data.data : []}
        />
      )}
    </div>
  );
}
