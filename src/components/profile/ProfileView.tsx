"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FiLock, FiMonitor, FiTrash2, FiUser } from "react-icons/fi";
import AppForm from "@/components/shared/app-form/AppForm";
import AppInput from "@/components/shared/app-input/AppInput";
import AppCheckbox from "@/components/shared/app-checkbox/AppCheckbox";
import AppButton from "@/components/shared/app-button/AppButton";
import SegmentedTabs from "@/components/shared/segmented-tabs/SegmentedTabs";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import { useT } from "@/i18n/LocaleProvider";
import { formatDateTime } from "@/lib/format";
import $SCHEMAS_REPOSITORY from "@/schemas/schemas.repo";
import {
  changePasswordAction,
  getLoginHistoryAction,
  getSessionsAction,
  revokeSessionAction,
  updateProfileAction,
} from "@/services/actions/auth.action";
import { confirmDialog, notify } from "@/services/utils/helpers/alerts";
import type {
  ActiveSessionItem,
  LoginHistoryItem,
  PublicUser,
} from "@/services/types/auth_interface";
import type { Paginated } from "@/services/types/api_interface";

const COMPONENTS = { input: AppInput, checkbox: AppCheckbox };

export default function ProfileView({
  user,
  initialSessions,
  initialHistory,
}: {
  user: PublicUser;
  initialSessions: ActiveSessionItem[];
  initialHistory: Paginated<LoginHistoryItem>;
}) {
  const { t, locale } = useT();
  const router = useRouter();
  const [tab, setTab] = useState<"info" | "password" | "sessions" | "history">(
    "info",
  );
  const [sessions, setSessions] = useState(initialSessions);
  const [history, setHistory] = useState(initialHistory);
  const [pending, startTransition] = useTransition();

  const profileSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Auth.updateProfileSchema(t),
    [t],
  );
  const passwordSchema = useMemo(
    () => $SCHEMAS_REPOSITORY.Auth.changePasswordSchema(t),
    [t],
  );

  const onSaveProfile = async (values: {
    fullName: string;
    phone: string;
    mfaEnabled: boolean;
  }) => {
    const res = await updateProfileAction({
      fullName: values.fullName.trim(),
      phone: values.phone.trim() || undefined,
      mfaEnabled: Boolean(values.mfaEnabled),
    });
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("app.savedSuccess"));
    router.refresh();
  };

  const onChangePassword = async (values: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) => {
    const res = await changePasswordAction(values);
    if (!res.ok) return notify.apiError(res.error);
    notify.success(t("app.updatedSuccess"));
  };

  const onRevokeSession = async (id: string) => {
    const ok = await confirmDialog({
      title: t("profile.revokeSession"),
      text: t("profile.confirmRevoke"),
      confirmText: t("app.confirm"),
      cancelText: t("app.cancel"),
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await revokeSessionAction(id);
      if (!res.ok) return notify.apiError(res.error);
      notify.success(t("app.updatedSuccess"));
      const refreshed = await getSessionsAction();
      if (refreshed.ok) setSessions(refreshed.data.data);
    });
  };

  const loadHistoryPage = (page: number) => {
    startTransition(async () => {
      const res = await getLoginHistoryAction({ page, limit: 15 });
      if (res.ok) setHistory(res.data.data);
      else notify.apiError(res.error);
    });
  };

  const sessionColumns: Column<ActiveSessionItem>[] = [
    {
      key: "device",
      header: t("profile.device"),
      cell: (s) => (
        <div className="max-w-xs truncate text-xs" title={s.userAgent}>
          {s.userAgent || "—"}
        </div>
      ),
    },
    {
      key: "ip",
      header: t("profile.ip"),
      cell: (s) => <span className="num text-xs">{s.ipAddress || "—"}</span>,
    },
    {
      key: "last",
      header: t("profile.lastActivity"),
      cell: (s) => (
        <span className="text-xs">
          {formatDateTime(s.lastActivityAt ?? s.createdAt, locale)}
        </span>
      ),
    },
    {
      key: "status",
      header: t("app.status"),
      cell: (s) =>
        s.isCurrent ? (
          <StatusBadge value="active" label={t("profile.currentSession")} />
        ) : (
          <StatusBadge value="info" label={t("status.active")} />
        ),
    },
    {
      key: "actions",
      header: t("app.actions"),
      align: "end",
      cell: (s) =>
        !s.isCurrent && (
          <AppButton
            size="sm"
            variant="destructive"
            onClick={() => onRevokeSession(s._id)}
          >
            <FiTrash2 className="size-3.5" />
            {t("profile.revokeSession")}
          </AppButton>
        ),
    },
  ];

  const historyColumns: Column<LoginHistoryItem>[] = [
    {
      key: "date",
      header: t("app.date"),
      cell: (h) => (
        <span className="text-xs">{formatDateTime(h.createdAt, locale)}</span>
      ),
    },
    {
      key: "result",
      header: t("profile.loginResult"),
      cell: (h) => (
        <StatusBadge
          value={h.success ? "active" : "inactive"}
          label={
            h.success ? t("profile.loginSuccess") : t("profile.loginFailed")
          }
        />
      ),
    },
    {
      key: "ip",
      header: t("profile.ip"),
      cell: (h) => <span className="num text-xs">{h.ipAddress || "—"}</span>,
    },
    {
      key: "reason",
      header: t("app.reason"),
      cell: (h) => (
        <span className="text-xs text-muted-foreground">{h.reason || "—"}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6 p-4 lg:p-6">
      <SegmentedTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "info", label: t("profile.infoTab") },
          { value: "password", label: t("profile.passwordTab") },
          { value: "sessions", label: t("profile.sessionsTab") },
          { value: "history", label: t("profile.historyTab") },
        ]}
      />

      {tab === "info" && (
        <div className="max-w-xl rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex size-12 items-center justify-center rounded-full bg-accent text-lg font-bold text-accent-foreground">
              {user.fullName.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <div className="font-bold">{user.fullName}</div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span dir="ltr">{user.email}</span>
                <StatusBadge value={user.role} />
              </div>
            </div>
          </div>

          <AppForm
            schema={profileSchema}
            defaultValues={{
              fullName: user.fullName,
              phone: user.phone ?? "",
              mfaEnabled: Boolean(user.mfaEnabled),
            }}
            components={COMPONENTS}
            buttonText={t("app.save")}
            onSubmit={onSaveProfile}
            layoutClassName="space-y-4"
            fields={[
              {
                name: "fullName",
                type: "input",
                label: t("owners.fullName"),
                props: { icon: <FiUser className="size-4" /> },
              },
              {
                name: "phone",
                type: "input",
                label: t("owners.phone"),
                props: { dir: "ltr", placeholder: "+201001234567" },
              },
              {
                name: "mfaEnabled",
                type: "checkbox",
                props: { label: t("profile.mfaEnable") },
              },
            ]}
          />
        </div>
      )}

      {tab === "password" && (
        <div className="max-w-xl rounded-2xl border border-border bg-card p-6 shadow-sm">
          <AppForm
            schema={passwordSchema}
            defaultValues={{
              currentPassword: "",
              newPassword: "",
              confirmPassword: "",
            }}
            components={COMPONENTS}
            buttonText={t("app.save")}
            onSubmit={onChangePassword}
            layoutClassName="space-y-4"
            fields={[
              {
                name: "currentPassword",
                type: "input",
                label: t("auth.currentPassword"),
                props: {
                  type: "password",
                  dir: "ltr",
                  icon: <FiLock className="size-4" />,
                },
              },
              {
                name: "newPassword",
                type: "input",
                label: t("auth.newPassword"),
                props: {
                  type: "password",
                  dir: "ltr",
                  icon: <FiLock className="size-4" />,
                },
              },
              {
                name: "confirmPassword",
                type: "input",
                label: t("auth.confirmPassword"),
                props: {
                  type: "password",
                  dir: "ltr",
                  icon: <FiLock className="size-4" />,
                },
              },
            ]}
          />
        </div>
      )}

      {tab === "sessions" && (
        <DataTable
          columns={sessionColumns}
          rows={sessions}
          rowKey={(r) => r._id}
          loading={pending}
          toolbar={
            <div className="flex items-center gap-2 text-sm font-semibold">
              <FiMonitor className="size-4 text-main-color" />
              {t("profile.sessionsTab")}
            </div>
          }
        />
      )}

      {tab === "history" && (
        <div className="space-y-4">
          <DataTable
            columns={historyColumns}
            rows={history.data}
            rowKey={(r) => r._id}
            loading={pending}
          />
          <TablePagination meta={history.meta} onPage={loadHistoryPage} />
        </div>
      )}
    </div>
  );
}
