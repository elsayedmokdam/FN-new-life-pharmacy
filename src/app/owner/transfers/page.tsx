import type { Metadata } from "next";
import { FiTruck } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import TransfersWorkbench from "@/components/inventory/TransfersWorkbench";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Branch Stock Transfers" };

export default async function OwnerTransfersPage() {
  const { t } = await getT();
  return (
    <div>
      <PageHeader
        icon={<FiTruck className="size-4" />}
        title={t("nav.transfers")}
      />
      <TransfersWorkbench />
    </div>
  );
}
