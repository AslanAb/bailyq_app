type SnapshotCacheEntry = {
  expiresAt: number;
  snapshot: unknown;
};

const SNAPSHOT_CACHE_TTL_MS = 45_000;
const snapshotCache = new Map<string, SnapshotCacheEntry>();

function buildSnapshotCacheKey(userId: string, timezone: string | null) {
  return `${userId}:${timezone ?? 'default'}`;
}

export function getCachedFinancialSnapshot(userId: string, timezone: string | null) {
  const key = buildSnapshotCacheKey(userId, timezone);
  const entry = snapshotCache.get(key);

  if (!entry || entry.expiresAt <= Date.now()) {
    snapshotCache.delete(key);
    return null;
  }

  return entry.snapshot;
}

export function setCachedFinancialSnapshot(
  userId: string,
  timezone: string | null,
  snapshot: unknown
) {
  snapshotCache.set(buildSnapshotCacheKey(userId, timezone), {
    snapshot,
    expiresAt: Date.now() + SNAPSHOT_CACHE_TTL_MS,
  });
}
