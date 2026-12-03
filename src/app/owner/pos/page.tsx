import type { Metadata } from "next";
import { FiShoppingCart } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import PosView from "@/components/pos/PosView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getSelectedBranchId } from "@/lib/serverBranch";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Point of Sale (POS)" };

export default async function OwnerPosPage() {
  const { t } = await getT();
  const meRes = await $SERVICE_REPOSITORY.Auth.me();
  const branches = meRes.ok ? meRes.data.data.branches : [];
  const selected = await getSelectedBranchId("owner", branches);
  const activeBranchId = selected || branches[0]?._id || "";
  const shiftRes = activeBranchId
    ? await $SERVICE_REPOSITORY.Shifts.getCurrentShift({
        branchId: activeBranchId,
      })
    : null;

  return (
    <div>
      <PageHeader
        icon={<FiShoppingCart className="size-5" />}
        title={t("pos.title")}
        subtitle={t("app.cashOnlyBadge")}
      />
      <PosView
        initialShift={shiftRes && shiftRes.ok ? shiftRes.data.data : null}
        initialBranchId={activeBranchId}
      />
    </div>
  );
}
