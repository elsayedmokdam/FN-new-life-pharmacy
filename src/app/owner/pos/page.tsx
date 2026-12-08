import type { Metadata } from "next";
import PosView from "@/components/pos/PosView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getSelectedBranchId } from "@/lib/serverBranch";

export const metadata: Metadata = { title: "Sales Invoice" };

export default async function OwnerPosPage() {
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
      <PosView
        initialShift={shiftRes && shiftRes.ok ? shiftRes.data.data : null}
        initialBranchId={activeBranchId}
      />
    </div>
  );
}
