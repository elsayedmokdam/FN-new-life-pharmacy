"use server";

import { cookies } from "next/headers";
import type { Locale } from "@/lib/format";

export async function setLocaleAction(locale: Locale) {
  const store = await cookies();
  store.set("locale", locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}
