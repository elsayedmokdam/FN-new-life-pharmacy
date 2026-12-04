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
    <header className="sticky top-0 z-20 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-card/85 px-3 py-2.5 backdrop-blur sm:flex-nowrap sm:px-6 sm:py-3">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-xl text-accent-foreground sm:size-11">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <h1 className="line-clamp-2 text-base font-bold leading-tight text-foreground sm:truncate sm:text-lg">
          {title}
        </h1>
        {subtitle && (
          <p className="line-clamp-2 text-xs text-muted-foreground sm:truncate">
            {subtitle}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:shrink-0 sm:justify-end">
          {actions}
        </div>
      )}
    </header>
  );
}
