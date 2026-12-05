import crypto from 'node:crypto';
import type { CheckResponse } from '../types.ts';

interface CacheEntry {
  readonly value: CheckResponse;
  readonly expiresAt: number;
}

const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_CACHE_ENTRIES = 500;

/**
 * In-memory 5-minute TTL cache keyed by SHA-256 hash of normalized transcript text.
 * Hashing the key ensures raw user call transcripts are never retained in memory.
 */
export class ResponseCache {
  private readonly store = new Map<string, CacheEntry>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;

  constructor(ttlMs: number = DEFAULT_TTL_MS, maxEntries: number = MAX_CACHE_ENTRIES) {
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
  }

  private hashKey(text: string): string {
    const normalized = text.trim().replace(/\s+/g, ' ').toLowerCase();
    return crypto.createHash('sha256').update(normalized).digest('hex');
  }

  get(text: string, now: number = Date.now()): CheckResponse | null {
    const key = this.hashKey(text);
    const entry = this.store.get(key);
    if (!entry) {
      return null;
    }
    if (now >= entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return { ...entry.value, cached: true };
  }

  set(text: string, value: CheckResponse, now: number = Date.now()): void {
    const key = this.hashKey(text);
    // Evict expired entries first, then oldest entry if capacity is reached.
    if (this.store.size >= this.maxEntries && !this.store.has(key)) {
      for (const [k, entry] of this.store.entries()) {
        if (now >= entry.expiresAt) {
          this.store.delete(k);
        }
      }
      if (this.store.size >= this.maxEntries) {
        const oldestKey = this.store.keys().next().value;
        if (oldestKey !== undefined) {
          this.store.delete(oldestKey);
        }
      }
    }
    this.store.set(key, {
      value: { ...value, cached: false },
      expiresAt: now + this.ttlMs,
    });
  }

  clear(): void {
    this.store.clear();
  }
}
