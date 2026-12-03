"use client";

import { cn } from "@/lib/utils";

interface Props {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  /** label of the empty ("all") option */
  all?: string;
  allLabel?: string;
  className?: string;
  ariaLabel?: string;
}

/** Compact native select for table filters. */
export default function FilterSelect({
  value,
  onChange,
  options,
  all,
  allLabel,
  className,
  ariaLabel,
}: Props) {
  const emptyLabel = all ?? allLabel ?? "All";
  return (
    <select
      aria-label={ariaLabel ?? emptyLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        "h-10 rounded-xl border border-transparent bg-muted px-3 text-sm text-foreground focus:border-main-color focus:outline-none",
        className,
      )}
    >
      <option value="">{emptyLabel}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
