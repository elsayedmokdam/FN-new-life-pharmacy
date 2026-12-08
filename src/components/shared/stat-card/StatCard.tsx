import { cn } from "@/lib/utils";

interface StatCardProps {
  title: string;
  children?: React.ReactNode;
  value?: React.ReactNode;
  icon?: React.ReactNode;
  hint?: React.ReactNode;
  accent?: string;
  className?: string;
}

/** KPI tile used by dashboards and financial summaries. */
export default function StatCard({
  title,
  children,
  value,
  icon,
  hint,
  accent = "bg-accent text-accent-foreground",
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-xl border border-border bg-card p-3 shadow-xs",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 break-words text-xs font-medium text-muted-foreground">
          {title}
        </p>
        {icon && (
          <span
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg text-base",
              accent,
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <div className="mt-1.5 min-w-0 break-words text-lg font-bold text-foreground sm:text-xl">
        {children ?? value}
      </div>
      {hint && <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}
