import type { Metadata } from "next";
import { FiSettings } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import SettingsView from "@/components/settings/SettingsView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getT } from "@/i18n/server";
import type { AdminPlatformContact } from "@/services/types/settings_interface";

export const metadata: Metadata = { title: "Platform Settings" };

export default async function AdminSettingsPage() {
  const { t } = await getT();
  const [res, contactRes] = await Promise.all([
    $SERVICE_REPOSITORY.Settings.getPlatform(),
    $SERVICE_REPOSITORY.Settings.getPlatformContact(),
  ]);

  return (
    <div>
      <PageHeader
        icon={<FiSettings className="size-5" />}
        title={t("nav.platformSettings")}
      />
      {!res.ok ? (
        <div className="p-6">
          <ApiError error={res.error} />
        </div>
      ) : (
        <SettingsView
          role="super_admin"
          platform={res.data.data}
          platformContact={
            contactRes.ok
              ? (contactRes.data.data as AdminPlatformContact)
              : null
          }
        />
      )}
    </div>
  );
}
