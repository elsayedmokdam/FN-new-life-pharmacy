import type { Metadata } from "next";
import "./globals.css";
import React from "react";
import { Toaster } from "react-hot-toast";
import AppShell, { Viewer } from "@/components/app-shell/AppShell";
import ThemeProvider from "@/components/theme/ThemeProvider";
import Providers from "./_providers/Providers";
import { getMyToken } from "@/services/utils/helpers/getMyToken";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { dictionaryFor, getLocale } from "@/i18n/server";
import { getSelectedBranchId } from "@/lib/serverBranch";
import type {
  BranchSummary,
  PublicUser,
  SubscriptionSummary,
} from "@/services/types/auth_interface";

export const metadata: Metadata = {
  title: { default: "Newlife Pharmacy", template: "%s | Newlife Pharmacy" },
  description: "Multi-Tenant Cloud Pharmacy Management System",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  let viewer: Viewer | null = null;
  let profile: PublicUser | null = null;
  let branches: BranchSummary[] = [];
  let subscription: SubscriptionSummary | null = null;
  let unread = 0;
  let currency = "EGP";
  let selectedBranchId = "";
  let sessionExpired = false;

  const token = await getMyToken();
  if (token) {
    const [meRes, notifRes, bizRes] = await Promise.all([
      $SERVICE_REPOSITORY.Auth.me(),
      $SERVICE_REPOSITORY.Notifications.getNotifications({
        page: "1",
        limit: "1",
        unread: "true",
      }),
      token.role !== "super_admin"
        ? $SERVICE_REPOSITORY.Settings.getBusiness()
        : Promise.resolve(null),
    ]);

    if (meRes.ok) {
      profile = meRes.data.data.user;
      branches = meRes.data.data.branches ?? [];
      subscription = meRes.data.data.subscription ?? null;
      selectedBranchId = await getSelectedBranchId(profile.role, branches);
      viewer = {
        id: profile._id,
        name: profile.fullName,
        email: profile.email,
        role: profile.role,
        permissions: profile.permissions,
        branches,
        subscription,
      };
    } else if (meRes.error.status === 401) {
      sessionExpired = true;
    } else {
      viewer = {
        id: token.userId ?? "",
        name: (token.name as string) ?? "",
        email: (token.email as string) ?? "",
        role: token.role ?? "staff",
        branches: [],
        subscription: null,
      };
    }

    if (notifRes.ok) {
      unread = notifRes.data.data.meta.unreadCount ?? 0;
    } else if (notifRes.error.status === 401) {
      sessionExpired = true;
    }

    if (bizRes && bizRes.ok && bizRes.data.data.currency) {
      currency = bizRes.data.data.currency;
    }
  }

  const preloadedState = {
    user: { profile, branches, subscription },
    ui: {
      privacy: false,
      unreadNotifications: unread,
      selectedBranchId,
      currency,
    },
  };

  return (
    <html
      lang={locale}
      dir={locale === "ar" ? "rtl" : "ltr"}
      suppressHydrationWarning
    >
      <body>
        <ThemeProvider>
          <Providers
            preloadedState={preloadedState}
            sessionExpired={sessionExpired}
            locale={locale}
            dict={dictionaryFor(locale)}
          >
            <AppShell viewer={viewer}>{children}</AppShell>
            <Toaster
              position="top-center"
              toastOptions={{
                style: {
                  background: "var(--popover)",
                  color: "var(--popover-foreground)",
                  border: "1px solid var(--border)",
                },
              }}
            />
          </Providers>
        </ThemeProvider>
      </body>
    </html>
  );
}
