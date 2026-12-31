/** Bounded LRU cache for synthesized combat audio buffers. */
export class CueCache<T> {
  private entries = new Map<string, { value: T; bytes: number }>();
  private used = 0;
  constructor(private readonly maxBytes = 16 * 1024 * 1024) {}
  get(key: string): T | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.value;
  }
  set(key: string, value: T, bytes: number): void {
    const old = this.entries.get(key);
    if (old) { this.used -= old.bytes; this.entries.delete(key); }
    const size = Number.isFinite(bytes) ? Math.max(0, bytes) : 0;
    if (size > this.maxBytes) return;
    while (this.used + size > this.maxBytes && this.entries.size) {
      const oldest = this.entries.keys().next().value as string;
      const entry = this.entries.get(oldest)!;
      this.entries.delete(oldest);
      this.used -= entry.bytes;
    }
    this.entries.set(key, { value, bytes: size });
    this.used += size;
  }
  clear(): void { this.entries.clear(); this.used = 0; }
}
