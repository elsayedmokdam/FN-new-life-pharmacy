"use client";

import { useEffect, useRef, useState } from "react";
import { signOut, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { notify } from "@/services/utils/helpers/alerts";
import { purgeAllClientCaches } from "@/lib/cacheInvalidation";
import { useT } from "@/i18n/LocaleProvider";

export default function SessionGuard({
  sessionExpired = false,
}: {
  sessionExpired?: boolean;
}) {
  const { data: session } = useSession();
  const router = useRouter();
  const { t } = useT();
  const [timedOut, setTimedOut] = useState(false);
  const hasNotifiedRef = useRef(false);
  const isExpired = sessionExpired || !!session?.error || timedOut;

  useEffect(() => {
    if (!isExpired) {
      hasNotifiedRef.current = false;
      return;
    }
    if (hasNotifiedRef.current) return;
    hasNotifiedRef.current = true;
    purgeAllClientCaches();
    notify.error(t("auth.sessionExpired"));
    signOut({ redirect: false }).then(() => {
      router.push("/signin");
      router.refresh();
    });
  }, [isExpired, router, t]);

  useEffect(() => {
    if (!session?.sessionExpires) return;
    const ms = session.sessionExpires - Date.now();
    const id = setTimeout(
      () => setTimedOut(true),
      Math.min(Math.max(ms, 0) + 500, 2 ** 31 - 1),
    );
    return () => clearTimeout(id);
  }, [session?.sessionExpires]);

  return null;
}
