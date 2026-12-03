import type { Metadata } from "next";
import { FiUser } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import ProfileView from "@/components/profile/ProfileView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { firstError } from "@/services/utils/helpers/firstError";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const { t } = await getT();
  const [meRes, sessRes, histRes] = await Promise.all([
    $SERVICE_REPOSITORY.Auth.me(),
    $SERVICE_REPOSITORY.Auth.getSessions(),
    $SERVICE_REPOSITORY.Auth.getLoginHistory({ page: 1, limit: 15 }),
  ]);

  const err = firstError(meRes, sessRes, histRes);

  return (
    <div>
      <PageHeader
        icon={<FiUser className="size-5" />}
        title={t("profile.title")}
      />
      {err ? (
        <div className="p-6">
          <ApiError error={err} />
        </div>
      ) : (
        <ProfileView
          user={meRes.ok ? meRes.data.data.user : ({} as any)}
          initialSessions={sessRes.ok ? sessRes.data.data : []}
          initialHistory={
            histRes.ok
              ? histRes.data.data
              : { count: 0, data: [], meta: { page: 1, limit: 15, total: 0, totalPages: 1 } }
          }
        />
      )}
    </div>
  );
}
