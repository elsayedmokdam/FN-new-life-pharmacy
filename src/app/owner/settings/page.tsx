import type { Metadata } from "next";
import { FiSettings } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import SettingsView from "@/components/settings/SettingsView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { firstError } from "@/services/utils/helpers/firstError";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Settings" };

export default async function OwnerSettingsPage() {
  const { t } = await getT();
  const [bizRes, invRes, waRes, profileRes] = await Promise.all([
    $SERVICE_REPOSITORY.Settings.getBusiness(),
    $SERVICE_REPOSITORY.Settings.getInventory(),
    $SERVICE_REPOSITORY.Whatsapp.getSettings(),
    $SERVICE_REPOSITORY.Settings.getProfile(),
  ]);
  const err = firstError(bizRes, invRes, waRes);

  return (
    <div>
      <PageHeader
        icon={<FiSettings className="size-5" />}
        title={t("settings.title")}
      />
      {err ? (
        <div className="p-6">
          <ApiError error={err} />
        </div>
      ) : (
        <SettingsView
          role="owner"
          pharmacyProfile={profileRes.ok ? profileRes.data.data : null}
          business={bizRes.ok ? bizRes.data.data : null}
          inventory={invRes.ok ? invRes.data.data : null}
          whatsapp={waRes.ok ? waRes.data.data : null}
        />
      )}
    </div>
  );
}
