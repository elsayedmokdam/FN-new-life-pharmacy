import type { Metadata } from "next";
import { FiSettings } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import SettingsView from "@/components/settings/SettingsView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Settings" };

export default async function StaffSettingsPage() {
  const { t } = await getT();
  const profileRes = await $SERVICE_REPOSITORY.Settings.getProfile();
  return (
    <div>
      <PageHeader
        icon={<FiSettings className="size-5" />}
        title={t("settings.title")}
      />
      <SettingsView
        role="staff"
        pharmacyProfile={profileRes.ok ? profileRes.data.data : null}
      />
    </div>
  );
}
