"use client";

import { useT } from "@/i18n/LocaleProvider";
import { cn } from "@/lib/utils";

const STYLES: Record<string, string> = {
  active:
    "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  approved:
    "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  completed:
    "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  in_stock:
    "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  open: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  balanced:
    "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  sellable:
    "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  restocked_sellable:
    "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  settled:
    "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  resolved:
    "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  deposit:
    "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",

  grace_period:
    "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  pending_review:
    "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  pending_approval:
    "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  pending:
    "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  requested:
    "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  in_transit:
    "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25",
  partially_received:
    "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  new_request:
    "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25",
  quotation_sent:
    "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/25",
  on_hold:
    "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  public_lead:
    "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/25",
  authenticated_owner:
    "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/25",
  quarantined:
    "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  applied:
    "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25",
  draft: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  low_stock:
    "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  partially_returned:
    "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  surplus:
    "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  warning:
    "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",

  inactive:
    "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  rejected:
    "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  expired: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  expired_only:
    "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  opened: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  suspended: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  cancelled: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  out_of_stock: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  fully_returned:
    "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  shortage: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  voided: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  critical: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  damaged: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  withdrawal: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",

  info: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25",
  ocr: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25",
  super_admin:
    "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/25",
  owner: "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/25",
  staff: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25",
  global: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25",
  tenant: "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/25",

  archived: "bg-muted text-muted-foreground border-border",
  depleted: "bg-muted text-muted-foreground border-border",
  reset: "bg-muted text-muted-foreground border-border",
  closed: "bg-muted text-muted-foreground border-border",
  manual: "bg-muted text-muted-foreground border-border",

  // Multi-method payments & customer ledger
  cash: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  wallet: "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/25",
  bank_transfer: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25",
  visa: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/25",
  mixed: "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/25",
  credit: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  paid: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  partial: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  unpaid: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  reopened: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  collection: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  overpayment_credit: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  return_credit: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25",
  credit_applied: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  invoice_charge: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  invoice_payment: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  manual_adjustment: "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/25",

  // Delivery lifecycle, collection statuses & personnel types
  pending_delivery: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  preparing: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25",
  out_for_delivery: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/25",
  delivered: "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/25",
  returned: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  delivered_awaiting_collection: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  returned_awaiting_reconciliation: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/25",
  failed: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  pending_collection: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  partially_collected: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25",
  fully_collected: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  reconciliation_required: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  reversal: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  internal_employee: "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/25",
  external_individual: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25",
  external_company: "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/25",

  // Attendance & payroll
  not_started: "bg-muted text-muted-foreground border-border",
  on_time: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  late: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  missed: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  excused: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25",
  bonus: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  deduction: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  reversed: "bg-muted text-muted-foreground border-border",

  // Predictive inventory forecasting alerts & data quality
  normal:
    "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  approaching_low:
    "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25",
  insufficient_data:
    "bg-muted text-muted-foreground border-border",
  no_demand:
    "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/25",

  // Upgrade requests, support tickets, announcements & feedback
  contacted:
    "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25",
  negotiating:
    "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/25",
  in_progress:
    "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25",
  waiting_for_owner:
    "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  low: "bg-muted text-muted-foreground border-border",
  high: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/25",
  urgent: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  important:
    "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  published:
    "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  under_review:
    "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  planned:
    "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25",
  implemented:
    "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",

  // Multi-tenant WhatsApp Business Cloud API statuses
  connected:
    "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  disconnected: "bg-muted text-muted-foreground border-border",
  token_expired:
    "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25",
  error: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/25",
  queued: "bg-muted text-muted-foreground border-border",
  sent: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25",
  read: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  received:
    "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/25",
};

export default function StatusBadge({
  value,
  label,
  className,
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const { t } = useT();
  const translated = label ?? t(`status.${value}`);
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        STYLES[value] ?? "bg-muted text-foreground border-border",
        className,
      )}
    >
      {translated === `status.${value}` ? value : translated}
    </span>
  );
}
