import type { Metadata } from "next";
import { FiCreditCard } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import MySubscriptionView from "@/components/subscriptions/MySubscriptionView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "My Subscription" };

export default async function MySubscriptionPage() {
  const { t } = await getT();
  const [res, plansRes, reqsRes] = await Promise.all([
    $SERVICE_REPOSITORY.Subscriptions.getMySubscription(),
    $SERVICE_REPOSITORY.Subscriptions.getPlans({ status: "active" }),
    $SERVICE_REPOSITORY.UpgradeRequests.listMy({ page: 1, limit: 20 }),
  ]);

  return (
    <div>
      <PageHeader
        icon={<FiCreditCard className="size-5" />}
        title={t("subscription.myTitle")}
      />
      {!res.ok ? (
        <div className="p-6">
          <ApiError error={res.error} />
        </div>
      ) : (
        <MySubscriptionView
          data={res.data.data}
          availablePlans={plansRes.ok ? plansRes.data.data : []}
          initialUpgradeRequests={reqsRes.ok ? reqsRes.data.data.data : []}
          initialActiveRequest={
            reqsRes.ok ? reqsRes.data.data.activeRequest ?? null : null
          }
        />
      )}
    </div>
  );
}
