import { NextResponse } from "next/server";
import { redis } from "@/lib/redis";
import { checkId } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  // 簡易レート制限（IPあたり1時間10回）
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "x";
  const rk = `rl:reg:${ip}`;
  const n = await redis.incr(rk);
  if (n === 1) await redis.expire(rk, 3600);
  if (n > 10) return NextResponse.json({ error: "登録回数が多すぎます。しばらく待ってください" }, { status: 429 });

  const body = await req.json().catch(() => ({}));
  const id = body?.id;
  const e = typeof id === "string" ? checkId(id) : "IDが不正です";
  if (e) return NextResponse.json({ error: e }, { status: 400 });

  const token = crypto.randomUUID();
  const ok = await redis.hsetnx(`user:${id}`, "token", token); // 原子的に重複排除
  if (!ok) return NextResponse.json({ error: "このIDは既に使われています" }, { status: 409 });
  await redis.hset(`user:${id}`, { total_likes: 0, is_banned: 0, created: Date.now() });
  return NextResponse.json({ id, token });
}
