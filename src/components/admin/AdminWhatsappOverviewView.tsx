"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiMessageCircle,
  FiRefreshCw,
  FiSend,
  FiSlash,
} from "react-icons/fi";
import StatCard from "@/components/shared/stat-card/StatCard";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import FilterSelect from "@/components/shared/filter-select/FilterSelect";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import AppButton from "@/components/shared/app-button/AppButton";
import { useT } from "@/i18n/LocaleProvider";
import { formatDateTime } from "@/lib/format";
import { getAdminWhatsappOverviewAction } from "@/services/actions/whatsapp.action";
import { notify } from "@/services/utils/helpers/alerts";
import type {
  AdminWhatsappOverviewItem,
  AdminWhatsappOverviewPayload,
} from "@/services/types/whatsapp_interface";

export default function AdminWhatsappOverviewView() {
  const { t, locale } = useT();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [overview, setOverview] = useState<AdminWhatsappOverviewPayload | null>(
    null,
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminWhatsappOverviewAction({
        page,
        limit: 25,
        status: statusFilter || undefined,
      });
      if (res.ok && res.data?.data) {
        setOverview(res.data.data);
      } else if (!res.ok) {
        notify.apiError(res.error);
      }
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const summary = overview?.summary ?? {
    totalOwners: 0,
    connectedPharmacies: 0,
    disconnectedPharmacies: 0,
    failedIntegrations: 0,
    expiredTokens: 0,
    messageStats: { sent: 0, delivered: 0, read: 0, failed: 0, total: 0 },
    embeddedSignupConfigured: false,
  };

  const columns: Column<AdminWhatsappOverviewItem>[] = [
    {
      key: "pharmacy",
      header: t("whatsapp.adminColPharmacy"),
      cell: (r) => (
        <div className="text-xs">
          <div className="font-bold text-foreground">
            {r.pharmacyName || r.ownerName || "—"}
          </div>
          <div className="text-muted-foreground">{r.ownerEmail || "—"}</div>
        </div>
      ),
    },
    {
      key: "status",
      header: t("app.status"),
      cell: (r) => <StatusBadge value={r.connectionStatus} />,
    },
    {
      key: "phone",
      header: t("whatsapp.connectedPhone"),
      cell: (r) => (
        <div className="text-xs">
          <div className="font-mono font-semibold" dir="ltr">
            {r.displayPhoneNumber || "—"}
          </div>
          {r.verifiedName && (
            <div className="text-muted-foreground">{r.verifiedName}</div>
          )}
        </div>
      ),
    },
    {
      key: "connectedAt",
      header: t("whatsapp.connectedAt"),
      cell: (r) => (
        <span className="text-xs text-muted-foreground">
          {r.connectedAt ? formatDateTime(r.connectedAt, locale) : "—"}
        </span>
      ),
    },
    {
      key: "delivery",
      header: t("whatsapp.adminColDelivery"),
      cell: (r) => (
        <div className="flex flex-wrap gap-1 text-[11px]">
          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
            {r.deliveryStats.delivered + r.deliveryStats.read}
          </span>
          <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-semibold text-sky-700 dark:text-sky-300">
            {r.deliveryStats.sent}
          </span>
          {r.deliveryStats.failed > 0 && (
            <span className="rounded bg-red-500/15 px-1.5 py-0.5 font-semibold text-red-700 dark:text-red-300">
              {r.deliveryStats.failed}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "error",
      header: t("whatsapp.lastErrorLabel"),
      cell: (r) =>
        r.lastError ? (
          <span className="line-clamp-2 max-w-xs text-[11px] text-destructive">
            {r.lastError}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
  ];

  return (
    <div
      className="space-y-4 p-3 lg:p-4"
      data-testid="admin-whatsapp-overview"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-muted/30 px-4 py-2.5 text-xs text-muted-foreground">
        <span>{t("whatsapp.adminReadOnlyNotice")}</span>
        <AppButton
          size="sm"
          variant="outline"
          loading={loading}
          onClick={() => void load()}
        >
          <FiRefreshCw className="size-3.5" />
          {t("app.refresh")}
        </AppButton>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard
          title={t("whatsapp.adminStatConnected")}
          value={<span className="num">{summary.connectedPharmacies}</span>}
          icon={<FiCheckCircle className="size-5 text-emerald-500" />}
        />
        <StatCard
          title={t("whatsapp.adminStatDisconnected")}
          value={<span className="num">{summary.disconnectedPharmacies}</span>}
          icon={<FiSlash className="size-5 text-muted-foreground" />}
        />
        <StatCard
          title={t("whatsapp.adminStatFailed")}
          value={<span className="num">{summary.failedIntegrations}</span>}
          icon={<FiAlertTriangle className="size-5 text-red-500" />}
        />
        <StatCard
          title={t("whatsapp.adminStatMessages")}
          value={<span className="num">{summary.messageStats.total}</span>}
          hint={`${t("whatsapp.statDelivered")}: ${summary.messageStats.delivered + summary.messageStats.read} · ${t("whatsapp.statFailed")}: ${summary.messageStats.failed}`}
          icon={<FiSend className="size-5 text-sky-500" />}
        />
      </div>

      <DataTable
        columns={columns}
        rows={overview?.items ?? []}
        rowKey={(r) => r._id || r.tenantId || r.ownerEmail}
        loading={loading}
        storageKey="admin-whatsapp-overview"
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              value={statusFilter}
              onChange={(v) => {
                setPage(1);
                setStatusFilter(v);
              }}
              allLabel={t("app.all")}
              options={[
                { value: "connected", label: t("status.connected") },
                { value: "disconnected", label: t("status.disconnected") },
                { value: "token_expired", label: t("status.token_expired") },
                { value: "error", label: t("status.error") },
              ]}
            />
            {!summary.embeddedSignupConfigured && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                <FiMessageCircle className="size-3.5" />
                {t("whatsapp.notConfiguredAdminTitle")}
              </span>
            )}
          </div>
        }
      />

      {overview?.meta && (
        <TablePagination meta={overview.meta} onPage={setPage} />
      )}
    </div>
  );
}
