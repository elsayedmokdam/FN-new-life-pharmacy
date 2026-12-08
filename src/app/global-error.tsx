"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[GlobalError]", error?.digest || error?.message || "Unexpected root error");
  }, [error]);

  return (
    <html lang="ar" dir="rtl">
      <body className="flex min-h-screen items-center justify-center bg-neutral-50 p-6 font-sans text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
        <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 text-center shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
          <h1 className="text-lg font-bold">
            حدث خطأ غير متوقع / Unexpected Application Error
          </h1>
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
            يرجى إعادة المحاولة أو تحديث الصفحة. / Please retry or reload the page.
          </p>
          {error?.digest && (
            <p className="mt-2 font-mono text-xs text-neutral-500">
              Ref: {error.digest}
            </p>
          )}
          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
            >
              إعادة المحاولة / Retry
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl border border-neutral-300 px-4 py-2 text-sm font-semibold hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
            >
              تحديث / Reload
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
