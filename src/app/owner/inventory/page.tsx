import type { Metadata } from "next";
import { FiBox } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import InventoryView from "@/components/inventory/InventoryView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getSelectedBranchId } from "@/lib/serverBranch";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Inventory & Batches" };

export default async function OwnerInventoryPage() {
  const { t } = await getT();
  const meRes = await $SERVICE_REPOSITORY.Auth.me();
  const branchId = meRes.ok
    ? await getSelectedBranchId("owner", meRes.data.data.branches)
    : "";
  const stockRes = await $SERVICE_REPOSITORY.Inventory.getInventory({
    page: 1,
    limit: 25,
    branchId: branchId || undefined,
  });

  return (
    <div>
      <PageHeader
        icon={<FiBox className="size-5" />}
        title={t("inventory.title")}
      />
      {!stockRes.ok ? (
        <div className="p-6">
          <ApiError error={stockRes.error} />
        </div>
      ) : (
        <InventoryView
          initialStock={stockRes.data.data}
          isOwner={true}
          canAdjust={true}
        />
      )}
    </div>
  );
}
