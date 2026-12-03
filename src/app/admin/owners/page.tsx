import type { Metadata } from "next";
import { FiUsers } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import OwnersView from "@/components/admin/OwnersView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { firstError } from "@/services/utils/helpers/firstError";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Pharmacy Owners" };

export default async function OwnersPage() {
  const { t } = await getT();
  const [ownersRes, plansRes] = await Promise.all([
    $SERVICE_REPOSITORY.Owners.getOwners({ page: 1, limit: 20 }),
    $SERVICE_REPOSITORY.Subscriptions.getPlans({ status: "active" }),
  ]);
  const err = firstError(ownersRes, plansRes);

  return (
    <div>
      <PageHeader
        icon={<FiUsers className="size-5" />}
        title={t("owners.title")}
      />
      {err ? (
        <div className="p-6">
          <ApiError error={err} />
        </div>
      ) : (
        <OwnersView
          initial={
            ownersRes.ok
              ? ownersRes.data.data
              : {
                  count: 0,
                  data: [],
                  meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
                }
          }
          plans={plansRes.ok ? plansRes.data.data : []}
        />
      )}
    </div>
  );
}
