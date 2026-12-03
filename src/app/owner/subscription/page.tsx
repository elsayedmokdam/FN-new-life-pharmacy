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
  const res = await $SERVICE_REPOSITORY.Subscriptions.getMySubscription();

  return (
    <div>
      <PageHeader
        icon={<FiCreditCard className="size-5" />}
        title={t("subscription.myTitle")}
        // subtitle={t("app.cashOnlyBadge")}
      />
      {!res.ok ? (
        <div className="p-6">
          <ApiError error={res.error} />
        </div>
      ) : (
        <MySubscriptionView data={res.data.data} />
      )}
    </div>
  );
}
