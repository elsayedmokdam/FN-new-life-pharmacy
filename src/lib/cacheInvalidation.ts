"use client";

import { queryCache, type CacheTag } from "./queryCache";
import { pageStateCache } from "./pageStateCache";

export type MutationCacheEvent =
  | "sale_created"
  | "sales_return_created"
  | "return_inspection_resolved"
  | "purchase_saved"
  | "purchase_approved"
  | "purchase_return_mutated"
  | "medicine_mutated"
  | "customer_mutated"
  | "customer_balance_changed"
  | "shift_changed"
  | "daily_closing_changed"
  | "expense_mutated"
  | "inventory_mutated"
  | "branch_mutated"
  | "notification_mutated";

const INVALIDATION_MAP: Record<MutationCacheEvent, CacheTag[]> = {
  sale_created: [
    "sales",
    "inventory",
    "batches",
    "customers",
    "shifts",
    "daily-closing",
    "dashboard",
    "reports",
    "notifications",
  ],
  sales_return_created: [
    "sales",
    "sales-returns",
    "inventory",
    "batches",
    "customers",
    "shifts",
    "daily-closing",
    "dashboard",
    "reports",
  ],
  return_inspection_resolved: [
    "sales-returns",
    "inventory",
    "batches",
    "dashboard",
    "reports",
  ],
  purchase_saved: ["purchases", "suppliers"],
  purchase_approved: [
    "purchases",
    "inventory",
    "batches",
    "medicines",
    "medicine-lookup",
    "suppliers",
    "dashboard",
    "reports",
    "notifications",
  ],
  purchase_return_mutated: [
    "purchases",
    "inventory",
    "batches",
    "suppliers",
    "dashboard",
    "reports",
  ],
  medicine_mutated: ["medicines", "medicine-lookup", "inventory"],
  customer_mutated: ["customers"],
  customer_balance_changed: [
    "customers",
    "shifts",
    "daily-closing",
    "dashboard",
    "reports",
  ],
  shift_changed: ["shifts", "daily-closing", "dashboard", "reports"],
  daily_closing_changed: ["daily-closing", "dashboard", "reports"],
  expense_mutated: [
    "expenses",
    "shifts",
    "daily-closing",
    "dashboard",
    "reports",
  ],
  inventory_mutated: [
    "inventory",
    "batches",
    "dashboard",
    "reports",
    "notifications",
  ],
  branch_mutated: ["branches", "dashboard", "inventory"],
  notification_mutated: ["notifications"],
};

export function invalidateAfterMutation(event: MutationCacheEvent): void {
  const tags = INVALIDATION_MAP[event];
  if (tags?.length) {
    queryCache.invalidateTags(tags);
  }
}

/**
 * Purges ALL in-memory client query caches and preserved UI/draft states.
 * Must be called on logout, session expiry, user/tenant switch, or permission change.
 */
export function purgeAllClientCaches(): void {
  queryCache.clearAll();
  pageStateCache.clearAll();
}
