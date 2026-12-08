"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { signOut } from "next-auth/react";
import {
  FiActivity,
  FiAlertTriangle,
  FiBarChart2,
  FiBell,
  FiBox,
  FiBriefcase,
  FiChevronsLeft,
  FiChevronsRight,
  FiClipboard,
  FiClock,
  FiCreditCard,
  FiDollarSign,
  FiEye,
  FiEyeOff,
  FiFileText,
  FiGlobe,
  FiHome,
  FiLayers,
  FiLifeBuoy,
  FiLogOut,
  FiMapPin,
  FiMenu,
  FiMessageCircle,
  FiMessageSquare,
  FiPackage,
  FiPlusSquare,
  FiSearch,
  FiSettings,
  FiShoppingBag,
  FiShoppingCart,
  FiTruck,
  FiUser,
  FiUserCheck,
  FiUsers,
  FiVolume2,
  FiX,
} from "react-icons/fi";
import ThemeToggle from "../theme/ThemeToggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { useAppDispatch, useAppSelector } from "@/redux/store/hooks";
import { setPrivacy, setSelectedBranchId } from "@/redux/store/slices/uiSlice";
import { setPharmacyProfile } from "@/redux/store/slices/userSlice";
import { usePharmacyBranding } from "@/hooks/usePharmacyBranding";
import { useT } from "@/i18n/LocaleProvider";
import { setLocaleAction } from "@/services/actions/locale.action";
import { setSelectedBranchAction } from "@/services/actions/branch.action";
import {
  logoutAction,
  updateProfileAction,
} from "@/services/actions/auth.action";
import { purgeAllClientCaches } from "@/lib/cacheInvalidation";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/format";
import { roleHome } from "@/lib/roleHome";
import type {
  BranchSummary,
  StaffPermissions,
  SubscriptionSummary,
} from "@/services/types/auth_interface";
import type { RoleType } from "@/services/types/enums";

export interface Viewer {
  id: string;
  name: string;
  email: string;
  role: RoleType;
  permissions?: StaffPermissions;
  branches: BranchSummary[];
  subscription: SubscriptionSummary | null;
}

interface NavItem {
  key?: string;
  essential?: boolean;
  href: string;
  label: string;
  icon: typeof FiHome;
  exact?: boolean;
  badge?: number;
}

function Logo({
  homeHref,
  compact = false,
}: {
  homeHref: string;
  compact?: boolean;
}) {
  const { t } = useT();
  const branding = usePharmacyBranding();
  const titleText = branding.displayName;
  const subtitleText = branding.isPlatformContext
    ? t("app.subtitle")
    : branding.activeBranch?.name || branding.platformName;

  return (
    <Link
      href={homeHref}
      className={cn(
        "flex min-w-0 items-center gap-3",
        compact && "justify-center",
      )}
      aria-label={titleText}
      title={compact ? titleText : undefined}
    >
      {branding.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={branding.logoUrl}
          alt={titleText}
          className="size-10 shrink-0 rounded-xl border border-border bg-white object-contain p-0.5 shadow-sm"
        />
      ) : (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-main-color to-emerald-500 text-white shadow-md">
          <FiPlusSquare className="size-5" />
        </span>
      )}
      {!compact && (
        <div className="min-w-0">
          <span
            data-testid="sidebar-brand-name"
            className="block truncate text-base font-bold text-foreground"
          >
            {titleText}
          </span>
          <span className="block truncate text-[11px] text-muted-foreground">
            {subtitleText}
          </span>
        </div>
      )}
    </Link>
  );
}

export default function AppShell({
  viewer,
  children,
}: {
  viewer: Viewer | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const privacy = useAppSelector((s) => s.ui.privacy);
  const unread = useAppSelector((s) => s.ui.unreadNotifications);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);
  const workspaceVisibility = useAppSelector((s) => s.user.workspaceVisibility);
  const { t, locale } = useT();
  const branding = usePharmacyBranding();
  const [open, setOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [, startTransition] = useTransition();

  if (!viewer) return <>{children}</>;

  const homeHref = roleHome(viewer.role);

  const items: NavItem[] =
    viewer.role === "super_admin"
      ? [
          {
            href: "/admin/dashboard",
            label: t("nav.dashboard"),
            icon: FiHome,
            exact: true,
          },
          { href: "/admin/owners", label: t("nav.owners"), icon: FiUsers },
          {
            href: "/admin/subscriptions",
            label: t("nav.subscriptions"),
            icon: FiCreditCard,
          },
          {
            href: "/admin/medicines",
            label: t("nav.medicines"),
            icon: FiPackage,
          },
          {
            href: "/admin/services",
            label: t("nav.platformServices"),
            icon: FiBriefcase,
          },
          {
            href: "/admin/service-requests",
            label: t("nav.serviceRequests"),
            icon: FiClipboard,
          },
          {
            href: "/admin/whatsapp",
            label: t("nav.adminWhatsapp"),
            icon: FiMessageCircle,
          },
          {
            href: "/admin/support",
            label: t("nav.supportTickets"),
            icon: FiLifeBuoy,
          },
          {
            href: "/admin/announcements",
            label: t("nav.announcements"),
            icon: FiVolume2,
          },
          {
            href: "/admin/feedback",
            label: t("nav.feedback"),
            icon: FiMessageSquare,
          },
          {
            href: "/admin/audit-logs",
            label: t("nav.auditLogs"),
            icon: FiActivity,
          },
          {
            href: "/notifications",
            label: t("nav.notifications"),
            icon: FiBell,
            badge: unread,
          },
          {
            href: "/admin/settings",
            label: t("nav.platformSettings"),
            icon: FiSettings,
          },
        ]
      : viewer.role === "owner"
        ? (() => {
            const ownerNav: NavItem[] = [
              {
                key: "dashboard",
                essential: true,
                href: "/owner/dashboard",
                label: t("nav.dashboard"),
                icon: FiHome,
                exact: true,
              },
              { key: "pos", href: "/owner/pos", label: t("nav.pos"), icon: FiShoppingCart },
              {
                key: "branches",
                href: "/owner/branches",
                label: t("nav.branches"),
                icon: FiMapPin,
              },
              { key: "staff", href: "/owner/staff", label: t("nav.staff"), icon: FiUserCheck },
              {
                key: "medicines",
                href: "/owner/medicines",
                label: t("nav.medicines"),
                icon: FiPackage,
              },
              {
                key: "suppliers",
                href: "/owner/suppliers",
                label: t("nav.suppliers"),
                icon: FiTruck,
              },
              {
                key: "deliveryPersonnel",
                href: "/owner/delivery-personnel",
                label: t("nav.deliveryPersonnel"),
                icon: FiTruck,
              },
              {
                key: "customers",
                href: "/owner/customers",
                label: t("nav.customers"),
                icon: FiUsers,
              },
              {
                key: "inventory",
                href: "/owner/inventory",
                label: t("nav.inventory"),
                icon: FiBox,
              },
              {
                key: "availability",
                href: "/owner/availability",
                label: t("nav.availability"),
                icon: FiSearch,
              },
              {
                key: "transfers",
                href: "/owner/transfers",
                label: t("nav.transfers"),
                icon: FiTruck,
              },
              {
                key: "purchases",
                href: "/owner/purchases",
                label: t("nav.purchases"),
                icon: FiShoppingBag,
              },
              { key: "sales", href: "/owner/sales", label: t("nav.sales"), icon: FiFileText },
              {
                key: "pendingDeliveries",
                href: "/owner/pending-deliveries",
                label: t("nav.pendingDeliveries"),
                icon: FiTruck,
              },
              { key: "shifts", href: "/owner/shifts", label: t("nav.shifts"), icon: FiClock },
              {
                key: "dailyClosing",
                href: "/owner/daily-closing",
                label: t("nav.dailyClosing"),
                icon: FiDollarSign,
              },
              {
                key: "expenses",
                href: "/owner/expenses",
                label: t("nav.expenses"),
                icon: FiDollarSign,
              },
              {
                key: "reports",
                href: "/owner/reports",
                label: t("nav.reports"),
                icon: FiBarChart2,
              },
              {
                key: "mySubscription",
                essential: true,
                href: "/owner/subscription",
                label: t("nav.mySubscription"),
                icon: FiCreditCard,
              },
              {
                key: "platformServices",
                href: "/owner/services",
                label: t("nav.platformServices"),
                icon: FiBriefcase,
              },
              {
                key: "myServiceRequests",
                href: "/owner/service-requests",
                label: t("nav.myServiceRequests"),
                icon: FiClipboard,
              },
              {
                key: "whatsappIntegration",
                href: "/owner/whatsapp",
                label: t("nav.whatsappIntegration"),
                icon: FiMessageCircle,
              },
              {
                key: "helpSupport",
                href: "/owner/support",
                label: t("nav.helpSupport"),
                icon: FiLifeBuoy,
              },
              {
                key: "notifications",
                essential: true,
                href: "/notifications",
                label: t("nav.notifications"),
                icon: FiBell,
                badge: unread,
              },
              {
                key: "auditLogs",
                href: "/owner/audit-logs",
                label: t("nav.auditLogs"),
                icon: FiActivity,
              },
              {
                key: "settings",
                essential: true,
                href: "/owner/settings",
                label: t("nav.settings"),
                icon: FiSettings,
              },
            ];

            const hiddenSet = new Set(
              workspaceVisibility?.hiddenNavSections ?? [],
            );
            const visibleItems = ownerNav.filter(
              (item) => item.essential || !item.key || !hiddenSet.has(item.key),
            );
            const customOrder = workspaceVisibility?.navOrder ?? [];
            if (!customOrder.length) return visibleItems;

            const orderRank = new Map(customOrder.map((k, i) => [k, i]));
            const topEssential = visibleItems.filter((i) => i.key === "dashboard");
            const bottomEssential = visibleItems.filter(
              (i) => i.essential && i.key !== "dashboard",
            );
            const middle = visibleItems
              .filter((i) => !i.essential)
              .sort((a, b) => {
                const ra = a.key && orderRank.has(a.key) ? orderRank.get(a.key)! : 999;
                const rb = b.key && orderRank.has(b.key) ? orderRank.get(b.key)! : 999;
                return ra - rb;
              });
            return [...topEssential, ...middle, ...bottomEssential];
          })()
        : [
            {
              href: "/staff/dashboard",
              label: t("nav.dashboard"),
              icon: FiHome,
              exact: true,
            },
            { href: "/staff/pos", label: t("nav.pos"), icon: FiShoppingCart },
            { href: "/staff/sales", label: t("nav.sales"), icon: FiFileText },
            {
              href: "/staff/pending-deliveries",
              label: t("nav.pendingDeliveries"),
              icon: FiTruck,
            },
            {
              href: "/staff/customers",
              label: t("nav.customers"),
              icon: FiUsers,
            },
            {
              href: "/staff/purchases",
              label: t("nav.purchases"),
              icon: FiShoppingBag,
            },
            {
              href: "/staff/medicines",
              label: t("nav.medicines"),
              icon: FiPackage,
            },
            ...(viewer.permissions?.canSearchCrossBranch !== false
              ? [
                  {
                    href: "/staff/availability",
                    label: t("nav.availability"),
                    icon: FiSearch,
                  },
                ]
              : []),
            ...(viewer.permissions?.canRequestTransfers !== false ||
            viewer.permissions?.canApproveTransfers ||
            viewer.permissions?.canManageTransfers
              ? [
                  {
                    href: "/staff/transfers",
                    label: t("nav.transfers"),
                    icon: FiTruck,
                  },
                ]
              : []),
            { href: "/staff/shifts", label: t("nav.shifts"), icon: FiClock },
            ...(viewer.permissions?.canPerformDailyClosing ||
            viewer.permissions?.canViewDailyFinancialReports
              ? [
                  {
                    href: "/staff/daily-closing",
                    label: t("nav.dailyClosing"),
                    icon: FiDollarSign,
                  },
                ]
              : []),
            ...(viewer.permissions?.canPerformStockAdjustments
              ? [
                  {
                    href: "/staff/inventory",
                    label: t("nav.inventory"),
                    icon: FiLayers,
                  },
                ]
              : []),
            ...(viewer.permissions?.canRecordDrawerExpenses
              ? [
                  {
                    href: "/staff/expenses",
                    label: t("nav.expenses"),
                    icon: FiDollarSign,
                  },
                ]
              : []),
            {
              href: "/notifications",
              label: t("nav.notifications"),
              icon: FiBell,
              badge: unread,
            },
            {
              href: "/staff/settings",
              label: t("nav.settings"),
              icon: FiSettings,
            },
          ];

  const active = (href: string, exact?: boolean) =>
    exact
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);

  const logout = async () => {
    purgeAllClientCaches();
    dispatch(setPharmacyProfile(null));
    await logoutAction().catch(() => {});
    dispatch(setSelectedBranchId(""));
    await signOut({ redirect: false });
    router.push("/signin");
    router.refresh();
  };

  const switchLocale = () =>
    startTransition(async () => {
      const next = locale === "ar" ? "en" : "ar";
      await setLocaleAction(next);
      await updateProfileAction({ preferences: { language: next } }).catch(
        () => {},
      );
      router.refresh();
    });

  const switchBranch = (nextBranchId: string) =>
    startTransition(async () => {
      dispatch(setSelectedBranchId(nextBranchId));
      await setSelectedBranchAction(nextBranchId);
      router.refresh();
    });

  const sub = viewer.subscription;
  const subBanner =
    sub && sub.status === "grace_period"
      ? {
          tone: "warning" as const,
          text: t("subscription.bannerGrace", {
            date: formatDate(sub.graceEndsAt ?? sub.expiresAt, locale),
          }),
        }
      : sub && (sub.status === "expired" || sub.status === "suspended")
        ? {
            tone: "danger" as const,
            text: t("subscription.bannerReadOnly", {
              status: t(`status.${sub.status}`),
            }),
          }
        : null;

  const activeBranches =
    viewer.role === "staff"
      ? viewer.branches.filter((b) => b.status === "active")
      : viewer.branches;

  const renderNav = (compact = false, id?: string) => (
    <nav
      id={id}
      aria-label={t("nav.menu")}
      className={cn(
        "flex flex-1 flex-col gap-0.5 overflow-y-auto py-1",
        compact && "items-center",
      )}
    >
      {items.map(({ href, label, icon: Icon, exact, badge }) => (
        <Link
          key={href}
          href={href}
          onClick={() => setOpen(false)}
          aria-current={active(href, exact) ? "page" : undefined}
          aria-label={compact ? label : undefined}
          title={compact ? label : undefined}
          className={cn(
            "flex items-center rounded-lg text-[13px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset motion-reduce:transition-none",
            compact ? "relative size-9 justify-center" : "gap-2.5 px-2.5 py-1.5",
            active(href, exact)
              ? "bg-accent text-accent-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          <Icon className="size-4 shrink-0" />
          {!compact && <span className="flex-1 truncate">{label}</span>}
          {!!badge && badge > 0 && (
            <span
              className={cn(
                "rounded-full bg-red-500 px-1.5 text-[10px] font-bold leading-4 text-white",
                compact &&
                  "absolute end-0 top-0 min-w-4 px-1 text-center leading-4",
              )}
            >
              {badge > 99 ? "99+" : badge}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "no-print hidden shrink-0 flex-col gap-1.5 border-e border-sidebar-border bg-sidebar transition-[width] duration-300 ease-in-out lg:flex",
          desktopCollapsed ? "w-16 p-2" : "w-60 p-3",
        )}
      >
        <div
          className={cn(
            "flex min-h-10 items-center border-b border-sidebar-border pb-2.5",
            desktopCollapsed ? "justify-center" : "px-1",
          )}
        >
          <Logo homeHref={homeHref} compact={desktopCollapsed} />
        </div>
        <div className="mt-1 flex min-h-0 flex-1 flex-col">
          {renderNav(desktopCollapsed, "desktop-navigation")}
        </div>
        <div
          className={cn(
            "border-t border-sidebar-border pt-2",
            desktopCollapsed ? "flex justify-center" : "",
          )}
        >
          {desktopCollapsed ? (
            <span
              aria-label={`${viewer.name}, ${t(`roles.${viewer.role}`)}`}
              title={`${viewer.name} · ${t(`roles.${viewer.role}`)}`}
              className="flex size-9 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-foreground"
            >
              {viewer.name.slice(0, 1).toUpperCase()}
            </span>
          ) : (
            <>
              <p className="truncate px-2 text-xs font-semibold text-foreground">
                {viewer.name}
              </p>
              <p className="truncate px-2 text-[11px] text-muted-foreground">
                {t(`roles.${viewer.role}`)}
              </p>
            </>
          )}
        </div>
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("nav.menu")}
          tabIndex={-1}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
          className="no-print fixed inset-0 z-40 lg:hidden"
          onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}
        >
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setOpen(false)}
          />
          <aside className="absolute inset-y-0 start-0 flex w-68 max-w-[85vw] flex-col gap-1.5 bg-sidebar p-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <Logo homeHref={homeHref} />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t("app.close")}
                className="flex size-8 cursor-pointer items-center justify-center rounded-lg hover:bg-muted"
              >
                <FiX />
              </button>
            </div>
            <div className="mt-2 flex min-h-0 flex-1 flex-col">
              {renderNav(false, "mobile-navigation")}
            </div>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-border bg-card px-2 py-1 sm:flex-nowrap sm:px-3.5 lg:px-4">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none">
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label={t("nav.menu")}
              className="flex size-10 cursor-pointer items-center justify-center rounded-xl text-muted-foreground hover:bg-muted lg:hidden"
            >
              <FiMenu className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => setDesktopCollapsed((collapsed) => !collapsed)}
              aria-label={
                desktopCollapsed ? t("nav.expand") : t("nav.collapse")
              }
              aria-expanded={!desktopCollapsed}
              aria-controls="desktop-navigation"
              title={desktopCollapsed ? t("nav.expand") : t("nav.collapse")}
              className="hidden size-10 cursor-pointer items-center justify-center rounded-xl text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:flex"
            >
              {desktopCollapsed ? (
                <FiChevronsRight className="size-5 rtl:rotate-180" />
              ) : (
                <FiChevronsLeft className="size-5 rtl:rotate-180" />
              )}
            </button>

            {viewer.role !== "super_admin" && (
              <div className="hidden min-w-0 items-center gap-2 border-e border-border pe-2.5 md:flex">
                <span
                  data-testid="header-brand-name"
                  className="max-w-[180px] truncate text-sm font-bold text-foreground"
                >
                  {branding.displayName}
                </span>
              </div>
            )}

            {viewer.role !== "super_admin" && activeBranches.length > 0 && (
              <div className="flex items-center gap-1.5">
                <FiMapPin className="hidden size-4 text-main-color sm:block" />
                <select
                  aria-label={t("nav.branches")}
                  value={selectedBranchId}
                  onChange={(e) => switchBranch(e.target.value)}
                  className="h-9 w-[130px] max-w-full rounded-xl border border-input bg-background px-2 text-xs font-semibold text-foreground outline-none focus:border-ring sm:w-auto sm:max-w-[260px] sm:px-3 sm:text-sm"
                >
                  {viewer.role === "owner" && (
                    <option value="">{t("app.allBranches")}</option>
                  )}
                  {activeBranches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex w-full items-center justify-between gap-1 sm:w-auto sm:justify-start">
            {viewer.role !== "staff" && (
              <button
                type="button"
                onClick={() => dispatch(setPrivacy(!privacy))}
                aria-pressed={privacy}
                aria-label={privacy ? t("privacy.show") : t("privacy.hide")}
                title={privacy ? t("privacy.show") : t("privacy.hide")}
                className={cn(
                  "flex size-10 cursor-pointer items-center justify-center rounded-xl transition hover:bg-muted",
                  privacy
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground",
                )}
              >
                {privacy ? (
                  <FiEyeOff className="size-5" />
                ) : (
                  <FiEye className="size-5" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={switchLocale}
              aria-label={t("nav.language")}
              title={t("nav.language")}
              className="flex size-10 cursor-pointer items-center justify-center gap-1 rounded-xl text-sm font-semibold text-muted-foreground hover:bg-muted sm:h-10 sm:w-auto sm:px-2.5"
            >
              <FiGlobe className="size-4" />
              <span className="hidden sm:inline">
                {locale === "ar" ? "EN" : "عربي"}
              </span>
            </button>
            <ThemeToggle />
            <Link
              href="/notifications"
              aria-label={t("nav.notifications")}
              className="relative flex size-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted"
            >
              <FiBell className="size-5" />
              {unread > 0 && (
                <span className="absolute end-1.5 top-1.5 size-2.5 rounded-full bg-red-500 ring-2 ring-card" />
              )}
            </Link>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={t("nav.account")}
                  className="flex size-10 cursor-pointer items-center justify-center rounded-full bg-accent text-sm font-bold text-accent-foreground"
                >
                  {viewer.name.slice(0, 1).toUpperCase()}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60 rounded-xl p-1">
                <div className="px-3 py-2">
                  <p className="truncate text-sm font-semibold">
                    {viewer.name}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {viewer.email}
                  </p>
                </div>
                <DropdownMenuItem
                  onSelect={() => router.push("/profile")}
                  className="flex cursor-pointer items-center gap-2"
                >
                  <FiUser /> {t("nav.profile")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={logout}
                  className="flex cursor-pointer items-center gap-2 text-destructive"
                >
                  <FiLogOut /> {t("auth.signOut")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {subBanner && (
          <div
            className={cn(
              "no-print flex items-center gap-2 px-4 py-2 text-xs font-semibold",
              subBanner.tone === "warning"
                ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                : "bg-destructive/15 text-destructive",
            )}
          >
            <FiAlertTriangle className="size-4 shrink-0" />
            <span>{subBanner.text}</span>
          </div>
        )}

        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
