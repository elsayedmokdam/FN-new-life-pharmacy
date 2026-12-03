import Link from "next/link";
import { getT } from "@/i18n/server";

export default async function NotFound() {
  const { t } = await getT();
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <span className="num text-6xl font-extrabold text-main-color">404</span>
      <h1 className="text-xl font-bold">{t("app.notFoundTitle")}</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        {t("app.notFoundDesc")}
      </p>
      <Link
        href="/"
        className="inline-flex items-center rounded-xl bg-main-color px-5 py-2.5 text-sm font-semibold text-white hover:bg-main-color/90"
      >
        {t("app.backHome")}
      </Link>
    </div>
  );
}
