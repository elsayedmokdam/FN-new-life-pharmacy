import React from "react";

export interface PageName {
  name: string;
  href: string;
}

export interface PageHeaderProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  /** buttons / controls shown at the end of the bar */
  actions?: React.ReactNode;
  /** kept for backwards compatibility with the previous banner header (ignored) */
  pageName?: PageName[];
  bgColor?: string;
  iconBgColor?: string;
}

/** Compact app bar shown at the top of every page (sticky, follows the theme). */
export default function PageHeader({
  icon,
  title,
  subtitle,
  actions,
}: PageHeaderProps) {
  return (
    <header className="sticky top-0 z-20 flex min-h-11 flex-wrap items-center justify-between gap-x-2.5 gap-y-1 border-b border-border/80 bg-card/85 px-3 py-1 shadow-2xs backdrop-blur-md sm:min-h-12 sm:flex-nowrap sm:px-4 sm:py-1.5">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <div className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-accent/70 text-sm text-accent-foreground">
          {icon}
        </div>
        <div className="flex min-w-0 items-baseline gap-2">
          <h1 className="truncate text-sm font-bold tracking-tight text-foreground">
            {title}
          </h1>
          {subtitle && (
            <span className="hidden truncate text-[11px] font-medium text-muted-foreground md:inline">
              · {subtitle}
            </span>
          )}
        </div>
      </div>

      {actions && (
        <div className="flex w-full min-w-0 flex-wrap items-center justify-end gap-1.5 sm:w-auto sm:shrink-0 sm:flex-nowrap">
          {actions}
        </div>
      )}
    </header>
  );
}
