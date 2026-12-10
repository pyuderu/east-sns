import { NextResponse } from "next/server";
import { redis, describeError } from "@/lib/redis";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const a = await auth(req);
    if (!a) return NextResponse.json({ error: "認証エラー: IDまたはトークンが一致しません", code: "UNAUTHORIZED" }, { status: 401 });
    const [ttl, total] = await Promise.all([
      redis.ttl(`cooldown:${a.id}`),
      redis.hget<string>(`user:${a.id}`, "total_likes"),
    ]);
    return NextResponse.json({ id: a.id, total: Number(total ?? 0), banned: a.banned, cooldown: Math.max(0, ttl) });
  } catch (e) {
    console.error("[me] failed:", e);
    const d = describeError(e);
    return NextResponse.json({ error: d.error, code: d.code }, { status: d.status });
  }
}
