import { NextResponse } from "next/server";
import { redis, asRecord, asFields, describeError } from "@/lib/redis";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

// 自分のショップ状態（所持いいね・所有品・装備・使い切り在庫）
export async function GET(req: Request) {
  try {
    const a = await auth(req);
    if (!a) return NextResponse.json({ error: "認証エラー: IDまたはトークンが一致しません", code: "UNAUTHORIZED" }, { status: 401 });

    const p = redis.pipeline();
    p.hmget(`user:${a.id}`, "total_likes", "eq_badge", "eq_name_style");
    p.smembers(`owned:${a.id}`);
    p.hgetall(`stock:${a.id}`);
    const raw = await p.exec<unknown[]>();

    const u = asFields(raw[0], ["total_likes", "eq_badge", "eq_name_style"]);
    const owned = Array.isArray(raw[1]) ? (raw[1] as unknown[]).map(String) : [];
    const stockRaw = asRecord(raw[2]) ?? {};
    const stock: Record<string, number> = {};
    for (const [k, v] of Object.entries(stockRaw)) if (Number(v) > 0) stock[k] = Number(v);

    return NextResponse.json({
      balance: Number(u.total_likes ?? 0),
      owned,
      equipped: { badge: u.eq_badge, name_style: u.eq_name_style },
      stock,
    });
  } catch (e) {
    console.error("[shop:GET] failed:", e);
    const d = describeError(e);
    return NextResponse.json({ error: d.error, code: d.code }, { status: d.status });
  }
}
