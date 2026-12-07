"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiClock,
  FiLink,
  FiMessageCircle,
  FiPhone,
  FiRefreshCw,
  FiSend,
  FiShield,
  FiSlash,
  FiSliders,
} from "react-icons/fi";
import StatCard from "@/components/shared/stat-card/StatCard";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import SegmentedTabs from "@/components/shared/segmented-tabs/SegmentedTabs";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import AppButton from "@/components/shared/app-button/AppButton";
import { useT } from "@/i18n/LocaleProvider";
import { formatDateTime } from "@/lib/format";
import { launchMetaEmbeddedSignup } from "@/lib/metaEmbeddedSignup";
import {
  completeEmbeddedSignupAction,
  disconnectTenantWhatsappAction,
  fetchMetaWhatsappTemplatesAction,
  getTenantWhatsappConnectionAction,
  listTenantWhatsappMessagesAction,
  sendTenantWhatsappTestAction,
  startEmbeddedSignupAction,
  updateTenantWhatsappTemplatesAction,
  verifyTenantWhatsappConnectionAction,
} from "@/services/actions/whatsapp.action";
import { confirmDialog, notify } from "@/services/utils/helpers/alerts";
import type { Paginated } from "@/services/types/api_interface";
import {
  CONFIGURABLE_WHATSAPP_EVENTS,
  type MetaTemplateSummary,
  type TenantWhatsappConnectionPayload,
  type WhatsappEventType,
  type WhatsappMessageLogItem,
  type WhatsappTemplateConfig,
} from "@/services/types/whatsapp_interface";

export default function OwnerWhatsappIntegrationView() {
  const { t, locale } = useT();
  const [tab, setTab] = useState<"connection" | "templates" | "messages">(
    "connection",
  );
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const signupInFlightRef = useRef(false);
  const [verifying, setVerifying] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [payload, setPayload] =
    useState<TenantWhatsappConnectionPayload | null>(null);

  // Test send state
  const [testPhone, setTestPhone] = useState("");
  const [testTemplate, setTestTemplate] = useState("");
  const [sendingTest, setSendingTest] = useState(false);

  // Templates state
  const [templates, setTemplates] = useState<WhatsappTemplateConfig[]>([]);
  const [metaTemplates, setMetaTemplates] = useState<MetaTemplateSummary[]>([]);
  const [loadingMetaTpls, setLoadingMetaTpls] = useState(false);
  const [savingTemplates, setSavingTemplates] = useState(false);

  // Messages log state
  const [msgPage, setMsgPage] = useState(1);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [messages, setMessages] = useState<Paginated<WhatsappMessageLogItem>>({
    count: 0,
    data: [],
    meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
  });

  const loadConnection = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getTenantWhatsappConnectionAction();
      if (res.ok && res.data?.data) {
        setPayload(res.data.data);
        setTemplates(res.data.data.integration.templates ?? []);
      } else if (!res.ok) {
        notify.apiError(res.error);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMessages = useCallback(async () => {
    setLoadingMsgs(true);
    try {
      const res = await listTenantWhatsappMessagesAction({
        page: msgPage,
        limit: 20,
      });
      if (res.ok && res.data?.data) {
        setMessages(res.data.data);
      } else if (!res.ok) {
        notify.apiError(res.error);
      }
    } finally {
      setLoadingMsgs(false);
    }
  }, [msgPage]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadConnection();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadConnection]);

  useEffect(() => {
    if (tab !== "messages") return;
    const timer = setTimeout(() => {
      void loadMessages();
    }, 0);
    return () => clearTimeout(timer);
  }, [tab, loadMessages]);

  const handleLaunchEmbeddedSignup = async () => {
    // Synchronous single-flight lock prevents duplicate exchange of single-use OAuth codes
    if (signupInFlightRef.current) return;
    signupInFlightRef.current = true;
    setActionError(null);
    setActionSuccess(null);
    setConnecting(true);

    try {
      // Step 1: Request single-use CSRF OAuth state + public Meta App/Config IDs from backend
      const startRes = await startEmbeddedSignupAction();
      if (!startRes.ok) {
        notify.apiError(startRes.error);
        setActionError(startRes.error.message || t("whatsapp.connectFailed"));
        return;
      }
      const cfg = startRes.data.data;
      if (!cfg.configured || !cfg.state) {
        const msg = t("whatsapp.notConfiguredAdminError");
        setActionError(msg);
        notify.error(msg);
        return;
      }

      // Step 2: Launch official Meta Embedded Signup popup via Meta JS SDK
      const sdkResult = await launchMetaEmbeddedSignup({
        appId: cfg.appId,
        configId: cfg.configId,
        graphApiVersion: cfg.graphApiVersion,
      });

      // Step 3: Send authorization code + verified CSRF state to backend for secure server-side exchange
      // Note: Do NOT pass redirectUri for JS SDK FB.login flows (Meta binds JS SDK codes without a web redirect_uri)
      const completeRes = await completeEmbeddedSignupAction({
        code: sdkResult.code,
        state: cfg.state,
        wabaId: sdkResult.wabaId || undefined,
        phoneNumberId: sdkResult.phoneNumberId || undefined,
      });

      if (!completeRes.ok) {
        notify.apiError(completeRes.error);
        const oauthDetail =
          typeof completeRes.error.data === "object" &&
          completeRes.error.data !== null &&
          "issues" in completeRes.error.data &&
          typeof (completeRes.error.data as { issues?: { oauth?: string } })
            .issues?.oauth === "string"
            ? (completeRes.error.data as { issues: { oauth: string } }).issues
                .oauth
            : "";
        const baseMsg =
          completeRes.error.message || t("whatsapp.connectFailed");
        setActionError(oauthDetail ? `${baseMsg} — ${oauthDetail}` : baseMsg);
        return;
      }

      setActionSuccess(t("whatsapp.connectedSuccess"));
      notify.success(t("whatsapp.connectedSuccess"));
      await loadConnection();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : t("whatsapp.connectFailed");
      setActionError(message);
      notify.error(message);
    } finally {
      signupInFlightRef.current = false;
      setConnecting(false);
    }
  };

  const handleVerify = async () => {
    setActionError(null);
    setActionSuccess(null);
    setVerifying(true);
    try {
      const res = await verifyTenantWhatsappConnectionAction();
      if (!res.ok) {
        notify.apiError(res.error);
        setActionError(res.error.message || t("whatsapp.verifyFailed"));
        return;
      }
      if (res.data.data.connected) {
        setActionSuccess(t("whatsapp.verifySuccess"));
        notify.success(t("whatsapp.verifySuccess"));
      } else {
        setActionError(res.data.data.lastError || t("whatsapp.verifyFailed"));
      }
      await loadConnection();
    } finally {
      setVerifying(false);
    }
  };

  const handleDisconnect = async () => {
    const ok = await confirmDialog({
      title: t("whatsapp.disconnectTitle"),
      text: t("whatsapp.disconnectConfirmText"),
      confirmText: t("whatsapp.disconnectBtn"),
      cancelText: t("app.cancel"),
      danger: true,
    });
    if (!ok) return;

    setActionError(null);
    setActionSuccess(null);
    setDisconnecting(true);
    try {
      const res = await disconnectTenantWhatsappAction();
      if (!res.ok) {
        notify.apiError(res.error);
        return;
      }
      setActionSuccess(t("whatsapp.disconnectedSuccess"));
      notify.success(t("whatsapp.disconnectedSuccess"));
      await loadConnection();
    } finally {
      setDisconnecting(false);
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingTest(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await sendTenantWhatsappTestAction({
        recipientPhone: testPhone.trim() || undefined,
        templateName: testTemplate.trim() || undefined,
        languageCode: locale === "ar" ? "ar" : "en_US",
      });
      if (!res.ok) {
        notify.apiError(res.error);
        setActionError(res.error.message || t("whatsapp.testFailed"));
        return;
      }
      setActionSuccess(t("whatsapp.testSuccess"));
      notify.success(t("whatsapp.testSuccess"));
      await loadConnection();
    } finally {
      setSendingTest(false);
    }
  };

  const handleFetchMetaTemplates = async () => {
    setLoadingMetaTpls(true);
    try {
      const res = await fetchMetaWhatsappTemplatesAction();
      if (!res.ok) {
        notify.apiError(res.error);
        return;
      }
      setMetaTemplates(res.data.data ?? []);
      notify.success(t("whatsapp.metaTemplatesSynced"));
    } finally {
      setLoadingMetaTpls(false);
    }
  };

  const upsertTemplateRow = (
    eventType: WhatsappEventType,
    patch: Partial<WhatsappTemplateConfig>,
  ) => {
    setTemplates((prev) => {
      const idx = prev.findIndex((item) => item.eventType === eventType);
      if (idx === -1) {
        return [
          ...prev,
          {
            eventType,
            templateName: "",
            languageCode: "ar",
            category: "UTILITY",
            enabled: true,
            ...patch,
          },
        ];
      }
      return prev.map((item, i) => (i === idx ? { ...item, ...patch } : item));
    });
  };

  const handleSaveTemplates = async () => {
    const valid = templates.filter((tpl) => tpl.templateName.trim().length > 0);
    setSavingTemplates(true);
    try {
      const res = await updateTenantWhatsappTemplatesAction(
        valid.map((tpl) => ({
          ...tpl,
          templateName: tpl.templateName.trim().toLowerCase(),
        })),
      );
      if (!res.ok) {
        notify.apiError(res.error);
        return;
      }
      notify.success(t("app.updatedSuccess"));
      await loadConnection();
    } finally {
      setSavingTemplates(false);
    }
  };

  const integration = payload?.integration;
  const embeddedCfg = payload?.embeddedSignup;
  const stats = payload?.deliveryStats ?? {
    sent: 0,
    delivered: 0,
    read: 0,
    failed: 0,
    total: 0,
  };
  const isConnected = integration?.connectionStatus === "connected";
  const needsReconnect =
    integration?.connectionStatus === "token_expired" ||
    integration?.connectionStatus === "error";

  const messageColumns: Column<WhatsappMessageLogItem>[] = [
    {
      key: "direction",
      header: t("whatsapp.msgDirection"),
      cell: (r) => (
        <span className="text-xs font-semibold">
          {r.direction === "inbound"
            ? t("whatsapp.dirInbound")
            : t("whatsapp.dirOutbound")}
        </span>
      ),
    },
    {
      key: "recipient",
      header: t("whatsapp.msgRecipient"),
      cell: (r) => (
        <span className="font-mono text-xs" dir="ltr">
          {r.recipientPhone || "—"}
        </span>
      ),
    },
    {
      key: "event",
      header: t("whatsapp.msgEvent"),
      cell: (r) => (
        <div className="text-xs">
          <div className="font-semibold">{r.eventType}</div>
          {r.templateName && (
            <div className="font-mono text-[11px] text-muted-foreground">
              {r.templateName} ({r.languageCode})
            </div>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: t("app.status"),
      cell: (r) => (
        <div className="space-y-0.5">
          <StatusBadge value={r.status} />
          {r.errorMessage && (
            <div className="max-w-xs truncate text-[11px] text-destructive">
              {r.errorMessage}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "date",
      header: t("app.date"),
      cell: (r) => (
        <span className="text-xs text-muted-foreground">
          {formatDateTime(r.createdAt, locale)}
        </span>
      ),
    },
  ];

  return (
    <div
      className="space-y-4 p-3 lg:p-4"
      data-testid="owner-whatsapp-integration"
    >
      {/* Status Banner & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs
          value={tab}
          onChange={(v) =>
            setTab(v as "connection" | "templates" | "messages")
          }
          options={[
            { value: "connection", label: t("whatsapp.tabConnection") },
            { value: "templates", label: t("whatsapp.tabTemplates") },
            { value: "messages", label: t("whatsapp.tabMessages") },
          ]}
        />
        <AppButton
          size="sm"
          variant="outline"
          loading={loading}
          onClick={() => void loadConnection()}
        >
          <FiRefreshCw className="size-3.5" />
          {t("app.refresh")}
        </AppButton>
      </div>

      {actionError && (
        <div className="flex items-start gap-2 rounded-2xl border border-destructive/40 bg-destructive/10 p-3.5 text-xs text-destructive">
          <FiAlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {actionSuccess && (
        <div className="flex items-start gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-xs text-emerald-800 dark:text-emerald-200">
          <FiCheckCircle className="mt-0.5 size-4 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {tab === "connection" && (
        <div className="space-y-4">
          {/* Primary WhatsApp Business Connection Card */}
          <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <FiMessageCircle className="size-6" />
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-extrabold text-foreground">
                      {t("whatsapp.heroTitle")}
                    </h2>
                    <StatusBadge
                      value={integration?.connectionStatus || "disconnected"}
                    />
                  </div>
                  <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
                    {t("whatsapp.heroSubtitle")}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!isConnected ? (
                  <AppButton
                    loading={connecting}
                    disabled={!embeddedCfg?.configured && !connecting}
                    onClick={() => void handleLaunchEmbeddedSignup()}
                  >
                    <FiLink className="size-4" />
                    {needsReconnect
                      ? t("whatsapp.reconnectBtn")
                      : t("whatsapp.connectBtn")}
                  </AppButton>
                ) : (
                  <>
                    <AppButton
                      variant="outline"
                      size="sm"
                      loading={verifying}
                      onClick={() => void handleVerify()}
                    >
                      <FiRefreshCw className="size-3.5" />
                      {t("whatsapp.verifyBtn")}
                    </AppButton>
                    <AppButton
                      variant="outline"
                      size="sm"
                      loading={connecting}
                      onClick={() => void handleLaunchEmbeddedSignup()}
                    >
                      <FiLink className="size-3.5" />
                      {t("whatsapp.reconnectBtn")}
                    </AppButton>
                    <AppButton
                      variant="outline"
                      size="sm"
                      loading={disconnecting}
                      onClick={() => void handleDisconnect()}
                      className="text-destructive hover:bg-destructive/10"
                    >
                      <FiSlash className="size-3.5" />
                      {t("whatsapp.disconnectBtn")}
                    </AppButton>
                  </>
                )}
              </div>
            </div>

            {/* Missing Meta App Config Banner */}
            {embeddedCfg && !embeddedCfg.configured && (
              <div className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
                <FiAlertTriangle className="mt-0.5 size-4 shrink-0" />
                <div>
                  <div className="font-bold">
                    {t("whatsapp.notConfiguredAdminTitle")}
                  </div>
                  <p className="mt-0.5">{t("whatsapp.notConfiguredAdminError")}</p>
                </div>
              </div>
            )}

            {/* Connected Account Details */}
            {integration && (isConnected || integration.connectedAt) && (
              <div className="mt-5 grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-border bg-muted/30 p-3 text-xs">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <FiPhone className="size-3.5" />
                    {t("whatsapp.connectedPhone")}
                  </div>
                  <div
                    className="mt-1 font-mono text-sm font-bold text-foreground"
                    dir="ltr"
                  >
                    {integration.displayPhoneNumber || "—"}
                  </div>
                </div>
                <div className="rounded-2xl border border-border bg-muted/30 p-3 text-xs">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <FiShield className="size-3.5" />
                    {t("whatsapp.verifiedName")}
                  </div>
                  <div className="mt-1 text-sm font-bold text-foreground">
                    {integration.verifiedName || "—"}
                  </div>
                </div>
                <div className="rounded-2xl border border-border bg-muted/30 p-3 text-xs">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <FiClock className="size-3.5" />
                    {t("whatsapp.connectedAt")}
                  </div>
                  <div className="mt-1 text-xs font-semibold text-foreground">
                    {integration.connectedAt
                      ? formatDateTime(integration.connectedAt, locale)
                      : "—"}
                  </div>
                </div>
                <div className="rounded-2xl border border-border bg-muted/30 p-3 text-xs">
                  <div className="text-muted-foreground">
                    {t("whatsapp.wabaAndQuality")}
                  </div>
                  <div
                    className="mt-1 truncate font-mono text-xs font-semibold text-foreground"
                    dir="ltr"
                  >
                    {integration.wabaId || "—"}
                    {integration.qualityRating
                      ? ` · ${integration.qualityRating}`
                      : ""}
                  </div>
                </div>
              </div>
            )}

            {integration?.lastError && (
              <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                <strong>{t("whatsapp.lastErrorLabel")}: </strong>
                {integration.lastError}
              </div>
            )}
          </div>

          {/* Delivery KPIs */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              title={t("whatsapp.statSent")}
              value={<span className="num">{stats.sent}</span>}
              icon={<FiSend className="size-4" />}
            />
            <StatCard
              title={t("whatsapp.statDelivered")}
              value={<span className="num">{stats.delivered}</span>}
              icon={<FiCheckCircle className="size-4 text-emerald-500" />}
            />
            <StatCard
              title={t("whatsapp.statRead")}
              value={<span className="num">{stats.read}</span>}
              icon={<FiMessageCircle className="size-4 text-sky-500" />}
            />
            <StatCard
              title={t("whatsapp.statFailed")}
              value={<span className="num">{stats.failed}</span>}
              icon={<FiAlertTriangle className="size-4 text-red-500" />}
            />
          </div>

          {/* Send Test Message + Setup Guide */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <form
              onSubmit={handleSendTest}
              className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-xs"
            >
              <h3 className="text-sm font-bold text-foreground">
                {t("whatsapp.sendTestTitle")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("whatsapp.sendTestHint")}
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold">
                    {t("whatsapp.testRecipientPhone")}
                  </span>
                  <input
                    type="tel"
                    dir="ltr"
                    value={testPhone}
                    onChange={(e) => setTestPhone(e.target.value)}
                    placeholder="+20 100 000 0000"
                    className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold">
                    {t("whatsapp.testTemplateOptional")}
                  </span>
                  <input
                    type="text"
                    dir="ltr"
                    value={testTemplate}
                    onChange={(e) => setTestTemplate(e.target.value)}
                    placeholder="hello_world"
                    className="h-9 w-full rounded-xl border border-input bg-background px-3 font-mono text-xs outline-none focus:border-ring"
                  />
                </label>
              </div>
              <div className="flex justify-end">
                <AppButton
                  type="submit"
                  size="sm"
                  loading={sendingTest}
                  disabled={!isConnected}
                >
                  <FiSend className="size-3.5" />
                  {t("whatsapp.sendTestBtn")}
                </AppButton>
              </div>
            </form>

            <div className="space-y-2 rounded-2xl border border-border bg-card p-4 text-xs shadow-xs">
              <h3 className="text-sm font-bold text-foreground">
                {t("whatsapp.setupGuideTitle")}
              </h3>
              <ol className="list-inside list-decimal space-y-1.5 leading-relaxed text-muted-foreground">
                <li>{t("whatsapp.setupStep1")}</li>
                <li>{t("whatsapp.setupStep2")}</li>
                <li>{t("whatsapp.setupStep3")}</li>
                <li>{t("whatsapp.setupStep4")}</li>
              </ol>
            </div>
          </div>
        </div>
      )}

      {tab === "templates" && (
        <div className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
                <FiSliders className="size-4 text-main-color" />
                {t("whatsapp.templatesTitle")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("whatsapp.templatesSubtitle")}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {isConnected && (
                <AppButton
                  size="sm"
                  variant="outline"
                  loading={loadingMetaTpls}
                  onClick={() => void handleFetchMetaTemplates()}
                >
                  <FiRefreshCw className="size-3.5" />
                  {t("whatsapp.syncMetaTemplatesBtn")}
                </AppButton>
              )}
              <AppButton
                size="sm"
                loading={savingTemplates}
                onClick={() => void handleSaveTemplates()}
              >
                {t("app.save")}
              </AppButton>
            </div>
          </div>

          {metaTemplates.length > 0 && (
            <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs">
              <div className="mb-1.5 font-bold text-foreground">
                {t("whatsapp.metaApprovedListTitle")} ({metaTemplates.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {metaTemplates.map((mt) => (
                  <span
                    key={`${mt.name}:${mt.language}`}
                    className="rounded-lg border border-border bg-background px-2 py-0.5 font-mono text-[11px]"
                  >
                    {mt.name} ({mt.language}) · {mt.status}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            {CONFIGURABLE_WHATSAPP_EVENTS.map((ev) => {
              const row = templates.find((x) => x.eventType === ev) ?? {
                eventType: ev,
                templateName: "",
                languageCode: "ar",
                category: "UTILITY" as const,
                enabled: true,
              };
              return (
                <div
                  key={ev}
                  className="grid grid-cols-1 items-center gap-2 rounded-xl border border-border bg-muted/20 p-3 sm:grid-cols-12"
                >
                  <div className="text-xs font-semibold text-foreground sm:col-span-4">
                    {t(`whatsapp.event.${ev}`)}
                  </div>
                  <input
                    type="text"
                    dir="ltr"
                    placeholder="order_confirmation_ar"
                    value={row.templateName}
                    onChange={(e) =>
                      upsertTemplateRow(ev, { templateName: e.target.value })
                    }
                    className="h-9 rounded-lg border border-input bg-background px-2.5 font-mono text-xs sm:col-span-4"
                  />
                  <input
                    type="text"
                    dir="ltr"
                    placeholder="ar"
                    value={row.languageCode}
                    onChange={(e) =>
                      upsertTemplateRow(ev, { languageCode: e.target.value })
                    }
                    className="h-9 rounded-lg border border-input bg-background px-2.5 font-mono text-xs sm:col-span-2"
                  />
                  <label className="flex cursor-pointer items-center justify-end gap-1.5 text-xs font-semibold sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={row.enabled}
                      onChange={(e) =>
                        upsertTemplateRow(ev, { enabled: e.target.checked })
                      }
                      className="size-4 rounded"
                    />
                    {t("whatsapp.enabledLabel")}
                  </label>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "messages" && (
        <div className="space-y-3">
          <DataTable
            columns={messageColumns}
            rows={messages.data}
            rowKey={(r) => r._id}
            loading={loadingMsgs}
            storageKey="owner-whatsapp-messages"
          />
          <TablePagination meta={messages.meta} onPage={setMsgPage} />
        </div>
      )}
    </div>
  );
}
