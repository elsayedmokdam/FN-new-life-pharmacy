import type { Metadata } from "next";
import { FiSearch } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import AvailabilityView from "@/components/inventory/AvailabilityView";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Cross-Branch Availability" };

export default async function OwnerAvailabilityPage() {
  const { t } = await getT();
  return (
    <div>
      <PageHeader
        icon={<FiSearch className="size-5" />}
        title={t("inventory.availabilityTitle")}
        // subtitle={t("inventory.availabilitySub")}
      />
      <AvailabilityView />
    </div>
  );
}
