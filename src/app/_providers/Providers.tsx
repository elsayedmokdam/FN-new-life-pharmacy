"use client";

import { Provider } from "react-redux";
import { SessionProvider } from "next-auth/react";
import React, { useEffect, useState } from "react";
import { AppStore, makeStore, RootState } from "@/redux/store/store";
import { setUserContext } from "@/redux/store/slices/userSlice";
import {
  setCurrency,
  setPrivacy,
  setSelectedBranchId,
  setUnread,
} from "@/redux/store/slices/uiSlice";
import SessionGuard from "@/components/session-guard/SessionGuard";
import NetworkStatusProvider from "@/components/network/NetworkStatusProvider";
import CacheSessionSync from "@/components/cache/CacheSessionSync";
import DocumentTitleSync from "@/components/branding/DocumentTitleSync";
import ScannerKeyboardGuardProvider from "@/components/shared/barcode-scanner/ScannerKeyboardGuardProvider";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import type { Dict } from "@/i18n/dictionaries";
import type { Locale } from "@/lib/format";

interface ProvidersProps {
  children: React.ReactNode;
  preloadedState: Pick<RootState, "user" | "ui">;
  sessionExpired: boolean;
  locale: Locale;
  dict: Dict;
}

export default function Providers({
  children,
  preloadedState,
  sessionExpired,
  locale,
  dict,
}: ProvidersProps) {
  const [store] = useState<AppStore>(() => makeStore(preloadedState));
  const { user, ui } = preloadedState;

  useEffect(() => {
    store.dispatch(setUserContext(user));
    store.dispatch(setUnread(ui.unreadNotifications));
    store.dispatch(setSelectedBranchId(ui.selectedBranchId));
    store.dispatch(setCurrency(ui.currency));
  }, [store, user, ui.unreadNotifications, ui.selectedBranchId, ui.currency]);

  useEffect(() => {
    try {
      store.dispatch(setPrivacy(localStorage.getItem("privacy") === "1"));
    } catch {
      /* ignore */
    }
    return store.subscribe(() => {
      try {
        localStorage.setItem(
          "privacy",
          store.getState().ui.privacy ? "1" : "0",
        );
      } catch {
        /* ignore */
      }
    });
  }, [store]);

  return (
    <LocaleProvider locale={locale} dict={dict}>
      <SessionProvider refetchInterval={60} refetchOnWindowFocus>
        <Provider store={store}>
          <NetworkStatusProvider>
            <ScannerKeyboardGuardProvider />
            <CacheSessionSync />
            <DocumentTitleSync />
            <SessionGuard sessionExpired={sessionExpired} />
            {children}
          </NetworkStatusProvider>
        </Provider>
      </SessionProvider>
    </LocaleProvider>
  );
}
