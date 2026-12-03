"use client";

/**
 * Lightweight, non-jarring workspace skeleton shown only during cold dynamic
 * route transitions (when not served instantaneously from Router Cache).
 * Keeps visual continuity with AppShell without flashing a full-screen splash.
 */
export default function Loading() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="space-y-6 p-4 lg:p-6 animate-pulse"
    >
      {/* Page header skeleton */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 pb-4">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-muted" />
          <div className="space-y-2">
            <div className="h-5 w-44 rounded-lg bg-muted" />
            <div className="h-3 w-64 rounded-lg bg-muted/70" />
          </div>
        </div>
        <div className="h-9 w-28 rounded-xl bg-muted" />
      </div>

      {/* KPI / summary row skeleton */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-24 rounded-2xl border border-border/60 bg-card p-4"
          >
            <div className="h-3 w-24 rounded bg-muted" />
            <div className="mt-3 h-6 w-32 rounded-lg bg-muted/80" />
          </div>
        ))}
      </div>

      {/* Main table / panel skeleton */}
      <div className="space-y-3 rounded-2xl border border-border/60 bg-card p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="h-9 w-64 rounded-xl bg-muted" />
          <div className="h-9 w-36 rounded-xl bg-muted" />
        </div>
        <div className="space-y-2.5 pt-2">
          {[0, 1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="h-11 w-full rounded-xl bg-muted/60"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
