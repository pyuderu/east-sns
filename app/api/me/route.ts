import { NextResponse } from "next/server";
import { redis, asRecord, asFields, describeError } from "@/lib/redis";
import { auth } from "@/lib/auth";
import { readEquippedBadgeIds, badgeValuesOf } from "@/lib/shop";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const a = await auth(req);
    if (!a) return NextResponse.json({ error: "認証エラー: IDまたはトークンが一致しません", code: "UNAUTHORIZED" }, { status: 401 });
    const [ttl, uRaw, stockRaw] = await Promise.all([
      redis.ttl(`cooldown:${a.id}`),
      redis.hmget(`user:${a.id}`, "total_likes", "eq_badge", "eq_badges"),
      redis.hgetall(`stock:${a.id}`),
    ]);
    const u = asFields(uRaw, ["total_likes", "eq_badge", "eq_badges"]);
    const badges = badgeValuesOf(readEquippedBadgeIds(u));

    // 使い切りアイテムの在庫（次の投稿に適用される分）
    const stock: Record<string, number> = {};
    for (const [k, v] of Object.entries(asRecord(stockRaw) ?? {})) if (Number(v) > 0) stock[k] = Number(v);

    return NextResponse.json({
      id: a.id,
      total: Number(u.total_likes ?? 0),
      banned: a.banned,
      cooldown: Math.max(0, ttl),
      badges, // 装備中のバッジ（画像パス or 絵文字。最大5個・装備順）
      badge: badges[0] ?? "", // 旧クライアント互換（先頭の1個）
      stock,
    });
  } catch (e) {
    console.error("[me] failed:", e);
    const d = describeError(e);
    return NextResponse.json({ error: d.error, code: d.code }, { status: d.status });
  }
}
