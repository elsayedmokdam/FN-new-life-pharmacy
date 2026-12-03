import type { Metadata } from "next";
import { FiClock } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ShiftsView from "@/components/shifts/ShiftsView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getSelectedBranchId } from "@/lib/serverBranch";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Shifts & Handover" };

export default async function OwnerShiftsPage() {
  const { t } = await getT();
  const meRes = await $SERVICE_REPOSITORY.Auth.me();
  const branches = meRes.ok ? meRes.data.data.branches : [];
  const selected = await getSelectedBranchId("owner", branches);
  const activeBranchId = selected || branches[0]?._id || "";

  const [shiftRes, handoversRes, shiftsRes] = await Promise.all([
    activeBranchId
      ? $SERVICE_REPOSITORY.Shifts.getCurrentShift({ branchId: activeBranchId })
      : Promise.resolve(null),
    $SERVICE_REPOSITORY.Shifts.getHandovers({
      page: 1,
      limit: 25,
      branchId: selected || undefined,
    }),
    $SERVICE_REPOSITORY.Shifts.getShifts({
      page: 1,
      limit: 25,
      branchId: selected || undefined,
    }),
  ]);

  return (
    <div>
      <PageHeader
        icon={<FiClock className="size-5" />}
        title={t("shift.title")}
        // subtitle={t("app.cashOnlyBadge")}
      />
      <ShiftsView
        initialShift={shiftRes && shiftRes.ok ? shiftRes.data.data : null}
        initialBranchId={activeBranchId}
        initialHandovers={handoversRes.ok ? handoversRes.data.data : null}
        initialShifts={shiftsRes.ok ? shiftsRes.data.data : null}
        isOwner={true}
      />
    </div>
  );
}
