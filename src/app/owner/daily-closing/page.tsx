import type { Metadata } from "next";
import { FiDollarSign } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import DailyClosingView from "@/components/daily-closing/DailyClosingView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getSelectedBranchId } from "@/lib/serverBranch";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Daily Closing" };

export default async function OwnerDailyClosingPage() {
  const { t } = await getT();
  const meRes = await $SERVICE_REPOSITORY.Auth.me();
  const branches = meRes.ok ? meRes.data.data.branches : [];
  const selected = await getSelectedBranchId("owner", branches);
  const activeBranchId = selected || branches[0]?._id || "";

  const [previewRes, historyRes] = await Promise.all([
    activeBranchId
      ? $SERVICE_REPOSITORY.DailyClosing.preview({ branchId: activeBranchId })
      : Promise.resolve(null),
    $SERVICE_REPOSITORY.DailyClosing.list({
      page: 1,
      limit: 20,
      branchId: activeBranchId || undefined,
    }),
  ]);

  return (
    <div>
      <PageHeader
        icon={<FiDollarSign className="size-5" />}
        title={t("closing.title")}
        // subtitle={t("closing.subtitle")}
      />
      <DailyClosingView
        initialBranchId={activeBranchId}
        initialPreview={previewRes && previewRes.ok ? previewRes.data.data : null}
        initialPreviewError={
          previewRes && !previewRes.ok ? previewRes.error.message : null
        }
        initialHistory={
          historyRes.ok
            ? historyRes.data.data
            : { data: [], count: 0, meta: { page: 1, limit: 20, total: 0, totalPages: 1 } }
        }
        isOwner={true}
      />
    </div>
  );
}
