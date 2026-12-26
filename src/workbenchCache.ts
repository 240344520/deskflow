const PREFIX = 'desk_swr_v1:';

export type CachedEntry<T> = {
  data: T;
  savedAt: number;
};

export function readWorkbenchCache<T>(accountId: string | undefined, key: string): CachedEntry<T> | null {
  if (!accountId || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${PREFIX}${accountId}:${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedEntry<T>;
    if (!parsed || typeof parsed.savedAt !== 'number' || !('data' in parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeWorkbenchCache<T>(accountId: string | undefined, key: string, data: T): number {
  const savedAt = Date.now();
  if (!accountId || typeof window === 'undefined') return savedAt;
  try {
    window.localStorage.setItem(`${PREFIX}${accountId}:${key}`, JSON.stringify({ data, savedAt }));
  } catch {
    // Quota exceeded or private browsing — ignore silently
  }
  return savedAt;
}

export function clearWorkbenchCache(): void {
  if (typeof window === 'undefined') return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(PREFIX)) keys.push(k);
    }
    for (const k of keys) window.localStorage.removeItem(k);
  } catch {
    // Ignore storage errors
  }
}

export function formatCacheAge(savedAt: number): string {
  const mins = Math.max(0, Math.round((Date.now() - savedAt) / 60000));
  if (mins < 1) return '刚刚同步';
  if (mins < 60) return `${mins} 分钟前同步`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} 小时前同步`;
  return `${Math.round(hours / 24)} 天前同步`;
}
