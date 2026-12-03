"use client";

/**
 * User/tenant-scoped in-memory UI state, scroll position, and draft store.
 *
 * Security & privacy invariant:
 * - Strictly kept in memory (NEVER written to localStorage/sessionStorage) so sensitive
 *   pharmacy drafts, customer filters, or financial states are never persisted on shared
 *   pharmacy terminals and are wiped completely on logout or account switch.
 */
export class PageStateCache {
  private readonly maxEntries: number;
  private store = new Map<string, unknown>();

  constructor(maxEntries = 80) {
    this.maxEntries = maxEntries;
  }

  private fullKey(userScope: string, key: string): string {
    return `${userScope || "anon"}::${key}`;
  }

  get<T>(userScope: string, key: string): T | undefined {
    const k = this.fullKey(userScope, key);
    if (!this.store.has(k)) return undefined;
    const val = this.store.get(k) as T;
    // Touch LRU
    this.store.delete(k);
    this.store.set(k, val);
    return val;
  }

  set<T>(userScope: string, key: string, value: T): void {
    const k = this.fullKey(userScope, key);
    this.store.delete(k);
    this.store.set(k, value);
    while (this.store.size > this.maxEntries) {
      const oldest = this.store.keys().next().value;
      if (!oldest) break;
      this.store.delete(oldest);
    }
  }

  delete(userScope: string, key: string): void {
    this.store.delete(this.fullKey(userScope, key));
  }

  clearAll(): void {
    this.store.clear();
  }

  size(): number {
    return this.store.size;
  }
}

export const pageStateCache = new PageStateCache(80);
