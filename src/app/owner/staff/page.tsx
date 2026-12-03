import type { Metadata } from "next";
import { FiUserCheck } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import StaffView from "@/components/staff/StaffView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { firstError } from "@/services/utils/helpers/firstError";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Staff" };

export default async function StaffPage() {
  const { t } = await getT();
  const [staffRes, branchesRes] = await Promise.all([
    $SERVICE_REPOSITORY.Staff.getStaffList({ page: 1, limit: 20 }),
    $SERVICE_REPOSITORY.Branches.getBranches({ limit: 100 }),
  ]);
  const err = firstError(staffRes, branchesRes);

  return (
    <div>
      <PageHeader
        icon={<FiUserCheck className="size-5" />}
        title={t("staff.title")}
      />
      {err ? (
        <div className="p-6">
          <ApiError error={err} />
        </div>
      ) : (
        <StaffView
          initial={
            staffRes.ok
              ? staffRes.data.data
              : { count: 0, data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 1 } }
          }
          branches={branchesRes.ok ? branchesRes.data.data.data : []}
        />
      )}
    </div>
  );
}
