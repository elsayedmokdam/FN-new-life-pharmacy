import type { Metadata } from "next";
import { FiCreditCard } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import SubscriptionsView from "@/components/admin/SubscriptionsView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { firstError } from "@/services/utils/helpers/firstError";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Subscriptions" };

export default async function SubscriptionsPage() {
  const { t } = await getT();
  const [plansRes, subsRes, cashRes, ownersRes] = await Promise.all([
    $SERVICE_REPOSITORY.Subscriptions.getPlans(),
    $SERVICE_REPOSITORY.Subscriptions.getSubscriptions({ page: 1, limit: 25 }),
    $SERVICE_REPOSITORY.Subscriptions.getCashCollections({ page: 1, limit: 25 }),
    $SERVICE_REPOSITORY.Owners.getOwners({ page: 1, limit: 100 }),
  ]);
  const err = firstError(plansRes, subsRes, cashRes, ownersRes);

  return (
    <div>
      <PageHeader
        icon={<FiCreditCard className="size-5" />}
        title={t("nav.subscriptions")}
        // subtitle={t("app.cashOnlyBadge")}
      />
      {err ? (
        <div className="p-6">
          <ApiError error={err} />
        </div>
      ) : (
        <SubscriptionsView
          initialPlans={plansRes.ok ? plansRes.data.data : []}
          initialSubs={
            subsRes.ok
              ? subsRes.data.data
              : { count: 0, data: [], meta: { page: 1, limit: 25, total: 0, totalPages: 1 } }
          }
          initialCash={
            cashRes.ok
              ? cashRes.data.data
              : { count: 0, data: [], totalCollectedMinor: 0, meta: { page: 1, limit: 25, total: 0, totalPages: 1 } }
          }
          owners={ownersRes.ok ? ownersRes.data.data.data : []}
        />
      )}
    </div>
  );
}
