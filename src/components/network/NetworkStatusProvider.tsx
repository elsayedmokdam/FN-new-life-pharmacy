"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { useT } from "@/i18n/LocaleProvider";
import {
  networkMonitor,
  type ConnectionStatus,
  type NetworkMonitor,
  type NetworkSnapshot,
} from "@/lib/networkMonitor";
import { notify } from "@/services/utils/helpers/alerts";
import ConnectionStatusBanner from "./ConnectionStatusBanner";

interface NetworkContextValue {
  status: ConnectionStatus;
  checking: boolean;
  isOffline: boolean;
  isDegraded: boolean;
  retryNow: () => Promise<ConnectionStatus>;
}

const NetworkStatusContext = createContext<NetworkContextValue>({
  status: "online",
  checking: false,
  isOffline: false,
  isDegraded: false,
  retryNow: () => networkMonitor.checkConnectivity({ force: true }),
});

export function useNetworkStatus(): NetworkContextValue {
  return useContext(NetworkStatusContext);
}

const SERVER_SNAPSHOT: NetworkSnapshot = {
  status: "online",
  hasHadIncident: false,
  incidentId: 0,
  checking: false,
  lastLatencyMs: null,
  lastCheckedAt: null,
};

export default function NetworkStatusProvider({
  children,
  monitor = networkMonitor,
}: {
  children: React.ReactNode;
  monitor?: NetworkMonitor;
}) {
  const { t } = useT();
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  const snapshot = useSyncExternalStore(
    useCallback((cb) => monitor.subscribe(cb), [monitor]),
    useCallback(() => monitor.getSnapshot(), [monitor]),
    () => SERVER_SNAPSHOT,
  );

  useEffect(() => {
    const stopMonitor = monitor.start();
    const stopRecover = monitor.onRecover(() => {
      notify.success(tRef.current("network.backOnline"));
    });
    return () => {
      stopRecover();
      stopMonitor();
    };
  }, [monitor]);

  const retryNow = useCallback(
    () => monitor.checkConnectivity({ force: true }),
    [monitor],
  );

  const value: NetworkContextValue = {
    status: snapshot.status,
    checking: snapshot.checking,
    isOffline: snapshot.status === "offline",
    isDegraded: snapshot.status !== "online",
    retryNow,
  };

  return (
    <NetworkStatusContext.Provider value={value}>
      {children}
      <ConnectionStatusBanner
        status={snapshot.status}
        checking={snapshot.checking}
        onRetry={() => void retryNow()}
      />
    </NetworkStatusContext.Provider>
  );
}
