import type { Metadata } from "next";
import { FiClock } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ShiftsView from "@/components/shifts/ShiftsView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getSelectedBranchId } from "@/lib/serverBranch";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Shifts & Handover" };

export default async function StaffShiftsPage() {
  const { t } = await getT();
  const meRes = await $SERVICE_REPOSITORY.Auth.me();
  const branches = meRes.ok ? meRes.data.data.branches : [];
  const activeBranchId = await getSelectedBranchId("staff", branches);
  const shiftRes = activeBranchId
    ? await $SERVICE_REPOSITORY.Shifts.getCurrentShift({
        branchId: activeBranchId,
      })
    : null;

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
        initialHandovers={null}
        initialShifts={null}
        isOwner={false}
      />
    </div>
  );
}
