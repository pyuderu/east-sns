import { redis } from "@/lib/redis";

/** 装備中バッジの並びを保存する（サーバー専用）。eq_badge には先頭1個を同期して旧バージョンとの互換を保つ */
export async function saveBadgeIds(userId: string, ids: string[]) {
  const key = `user:${userId}`;
  const p = redis.pipeline();
  p.hset(key, { eq_badges: ids.join(",") });
  if (ids.length) p.hset(key, { eq_badge: ids[0] });
  else p.hdel(key, "eq_badge");
  await p.exec();
}
