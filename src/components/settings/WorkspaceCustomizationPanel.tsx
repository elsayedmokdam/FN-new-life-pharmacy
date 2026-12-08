"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FiArrowDown,
  FiArrowUp,
  FiEye,
  FiEyeOff,
  FiInfo,
  FiLayout,
  FiRotateCcw,
  FiSave,
} from "react-icons/fi";
import AppButton from "@/components/shared/app-button/AppButton";
import SearchInput from "@/components/shared/search-input/SearchInput";
import { useT } from "@/i18n/LocaleProvider";
import { useAppDispatch } from "@/redux/store/hooks";
import { setWorkspaceVisibility } from "@/redux/store/slices/userSlice";
import {
  getWorkspaceVisibilityAction,
  resetWorkspaceVisibilityAction,
  updateWorkspaceVisibilityAction,
} from "@/services/actions/settings.action";
import { confirmDialog, notify } from "@/services/utils/helpers/alerts";
import { safeAction } from "@/services/utils/safeAction";
import type {
  WorkspaceCatalogItem,
  WorkspaceVisibility,
} from "@/services/types/auth_interface";

export default function WorkspaceCustomizationPanel() {
  const { t } = useT();
  const dispatch = useAppDispatch();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  const [navCatalog, setNavCatalog] = useState<WorkspaceCatalogItem[]>([]);
  const [widgetCatalog, setWidgetCatalog] = useState<WorkspaceCatalogItem[]>([]);
  const [hiddenNav, setHiddenNav] = useState<string[]>([]);
  const [hiddenWidgets, setHiddenWidgets] = useState<string[]>([]);
  const [navOrder, setNavOrder] = useState<string[]>([]);

  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "visible" | "hidden">(
    "all",
  );

  useEffect(() => {
    let cancelled = false;
    getWorkspaceVisibilityAction()
      .then((res) => {
        if (cancelled) return;
        if (res.ok && res.data?.data) {
          const payload = res.data.data;
          setNavCatalog(payload.catalog.navSections);
          setWidgetCatalog(payload.catalog.dashboardWidgets);
          setHiddenNav(payload.workspaceVisibility.hiddenNavSections ?? []);
          setHiddenWidgets(
            payload.workspaceVisibility.hiddenDashboardWidgets ?? [],
          );
          const storedOrder = payload.workspaceVisibility.navOrder ?? [];
          const fullOrder = [
            ...storedOrder,
            ...payload.catalog.navSections
              .map((i) => i.key)
              .filter((k) => !storedOrder.includes(k)),
          ];
          setNavOrder(fullOrder);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const orderedNavItems = useMemo(() => {
    const map = new Map(navCatalog.map((item) => [item.key, item]));
    const keys = [
      ...navOrder.filter((k) => map.has(k)),
      ...navCatalog.map((i) => i.key).filter((k) => !navOrder.includes(k)),
    ];
    return keys.map((k) => map.get(k)!);
  }, [navCatalog, navOrder]);

  const query = search.trim().toLowerCase();

  const matchesItem = (
    item: WorkspaceCatalogItem,
    isHidden: boolean,
    scope: "nav" | "widget",
  ) => {
    if (filterMode === "visible" && isHidden) return false;
    if (filterMode === "hidden" && !isHidden) return false;
    if (!query) return true;
    const title = t(
      scope === "nav" ? `nav.${item.key}` : `workspace.widget.${item.key}`,
    ).toLowerCase();
    const desc = t(
      scope === "nav"
        ? `workspace.navDesc.${item.key}`
        : `workspace.widgetDesc.${item.key}`,
    ).toLowerCase();
    return title.includes(query) || desc.includes(query) || item.key.toLowerCase().includes(query);
  };

  const filteredNav = orderedNavItems.filter((item) =>
    matchesItem(item, hiddenNav.includes(item.key), "nav"),
  );
  const filteredWidgets = widgetCatalog.filter((item) =>
    matchesItem(item, hiddenWidgets.includes(item.key), "widget"),
  );

  const toggleNav = (key: string) => {
    setHiddenNav((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const toggleWidget = (key: string) => {
    setHiddenWidgets((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const moveNav = (key: string, dir: -1 | 1) => {
    setNavOrder((prev) => {
      const idx = prev.indexOf(key);
      if (idx < 0) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const applyUpdate = (ws: WorkspaceVisibility) => {
    setHiddenNav(ws.hiddenNavSections ?? []);
    setHiddenWidgets(ws.hiddenDashboardWidgets ?? []);
    const order = ws.navOrder ?? [];
    setNavOrder([
      ...order,
      ...navCatalog.map((i) => i.key).filter((k) => !order.includes(k)),
    ]);
    dispatch(setWorkspaceVisibility(ws));
    router.refresh();
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await updateWorkspaceVisibilityAction({
        hiddenNavSections: hiddenNav,
        hiddenDashboardWidgets: hiddenWidgets,
        navOrder,
      });
      if (!res.ok) {
        notify.apiError(res.error);
        return;
      }
      if (!res.data?.data) {
        notify.error(t("app.error"));
        return;
      }
      applyUpdate(res.data.data.workspaceVisibility);
      notify.success(t("workspace.savedSuccess"));
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    const ok = await confirmDialog({
      title: t("app.confirm"),
      text: t("workspace.restoreDefaults"),
      confirmText: t("app.confirm"),
      cancelText: t("app.cancel"),
      danger: true,
    });
    if (!ok) return;
    setResetting(true);
    try {
      const res = await safeAction(() => resetWorkspaceVisibilityAction());
      if (!res.ok) {
        notify.apiError(res.error);
        return;
      }
      if (!res.data?.data) {
        notify.error(t("app.error"));
        return;
      }
      applyUpdate(res.data.data.workspaceVisibility);
      notify.success(t("workspace.resetSuccess"));
    } finally {
      setResetting(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
        {t("app.loading")}
      </div>
    );
  }

  const totalHiddenCount = hiddenNav.length + hiddenWidgets.length;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
              <FiLayout className="size-4 text-primary" />
              {t("workspace.title")}
            </h3>
            <p className="text-xs text-muted-foreground">
              {t("workspace.subtitle")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <AppButton
              size="sm"
              variant="outline"
              loading={resetting}
              disabled={saving}
              onClick={handleReset}
            >
              <FiRotateCcw className="size-3.5" />
              {t("workspace.restoreDefaults")}
            </AppButton>
            <AppButton
              size="sm"
              loading={saving}
              disabled={resetting}
              onClick={handleSave}
            >
              <FiSave className="size-3.5" />
              {t("app.save")}
            </AppButton>
          </div>
        </div>

        <div className="mt-3 flex items-start gap-2 rounded-xl border border-sky-500/25 bg-sky-500/5 px-3 py-2 text-xs text-muted-foreground">
          <FiInfo className="mt-0.5 size-4 shrink-0 text-sky-600 dark:text-sky-400" />
          <span>{t("workspace.safetyNotice")}</span>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder={t("workspace.searchPlaceholder")}
          />
          <div className="flex items-center gap-1 rounded-xl border border-border bg-muted/40 p-1 text-xs">
            {(["all", "visible", "hidden"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setFilterMode(mode)}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  filterMode === mode
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t(`workspace.filter.${mode}`)}
                {mode === "hidden" && totalHiddenCount > 0
                  ? ` (${totalHiddenCount})`
                  : ""}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Sidebar Navigation Sections */}
      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h4 className="text-sm font-bold text-foreground">
              {t("workspace.navSectionsTitle")}
            </h4>
            <p className="text-xs text-muted-foreground">
              {t("workspace.navSectionsHint")}
            </p>
          </div>
          <span className="text-xs text-muted-foreground">
            {navCatalog.length - hiddenNav.length} / {navCatalog.length}{" "}
            {t("workspace.visibleLabel")}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {filteredNav.map((item) => {
            const isHidden = hiddenNav.includes(item.key);
            const idx = navOrder.indexOf(item.key);
            return (
              <div
                key={item.key}
                className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 transition ${
                  isHidden
                    ? "border-dashed border-border bg-muted/30 opacity-75"
                    : "border-border bg-background"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-foreground">
                      {t(`nav.${item.key}`)}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        isHidden
                          ? "bg-muted text-muted-foreground"
                          : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      }`}
                    >
                      {isHidden
                        ? t("workspace.statusHidden")
                        : t("workspace.statusVisible")}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {t(`workspace.navDesc.${item.key}`)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    title={t("workspace.moveUp")}
                    disabled={idx <= 0}
                    onClick={() => moveNav(item.key, -1)}
                    className="rounded-lg border border-border p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-30"
                  >
                    <FiArrowUp className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    title={t("workspace.moveDown")}
                    disabled={idx < 0 || idx >= navOrder.length - 1}
                    onClick={() => moveNav(item.key, 1)}
                    className="rounded-lg border border-border p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-30"
                  >
                    <FiArrowDown className="size-3.5" />
                  </button>
                  <AppButton
                    size="sm"
                    variant={isHidden ? "outline" : "ghost"}
                    onClick={() => toggleNav(item.key)}
                  >
                    {isHidden ? (
                      <>
                        <FiEye className="size-3.5" />
                        {t("workspace.restore")}
                      </>
                    ) : (
                      <>
                        <FiEyeOff className="size-3.5" />
                        {t("workspace.hide")}
                      </>
                    )}
                  </AppButton>
                </div>
              </div>
            );
          })}
          {filteredNav.length === 0 && (
            <p className="col-span-full py-4 text-center text-xs text-muted-foreground">
              {t("app.noData")}
            </p>
          )}
        </div>
      </div>

      {/* Dashboard Widgets */}
      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h4 className="text-sm font-bold text-foreground">
              {t("workspace.dashboardWidgetsTitle")}
            </h4>
            <p className="text-xs text-muted-foreground">
              {t("workspace.dashboardWidgetsHint")}
            </p>
          </div>
          <span className="text-xs text-muted-foreground">
            {widgetCatalog.length - hiddenWidgets.length} /{" "}
            {widgetCatalog.length} {t("workspace.visibleLabel")}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {filteredWidgets.map((item) => {
            const isHidden = hiddenWidgets.includes(item.key);
            return (
              <div
                key={item.key}
                className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 transition ${
                  isHidden
                    ? "border-dashed border-border bg-muted/30 opacity-75"
                    : "border-border bg-background"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-foreground">
                      {t(`workspace.widget.${item.key}`)}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        isHidden
                          ? "bg-muted text-muted-foreground"
                          : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      }`}
                    >
                      {isHidden
                        ? t("workspace.statusHidden")
                        : t("workspace.statusVisible")}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {t(`workspace.widgetDesc.${item.key}`)}
                  </p>
                </div>

                <AppButton
                  size="sm"
                  variant={isHidden ? "outline" : "ghost"}
                  onClick={() => toggleWidget(item.key)}
                >
                  {isHidden ? (
                    <>
                      <FiEye className="size-3.5" />
                      {t("workspace.restore")}
                    </>
                  ) : (
                    <>
                      <FiEyeOff className="size-3.5" />
                      {t("workspace.hide")}
                    </>
                  )}
                </AppButton>
              </div>
            );
          })}
          {filteredWidgets.length === 0 && (
            <p className="col-span-full py-4 text-center text-xs text-muted-foreground">
              {t("app.noData")}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
