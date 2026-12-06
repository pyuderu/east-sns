import { NextResponse } from "next/server";
import { redis, describeError } from "@/lib/redis";
import { checkId } from "@/lib/validate";

export const dynamic = "force-dynamic";

const fail = (error: string, status: number, code: string) =>
  NextResponse.json({ error, code }, { status });

export async function POST(req: Request) {
  // 1) 入力検証（DBに触る前に行うので、DB障害中でもID不正の理由は返せる）
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail("リクエストの形式が不正です", 400, "BAD_REQUEST");
  }
  const id = (body as { id?: unknown })?.id;
  if (typeof id !== "string") return fail("IDが入力されていません", 400, "BAD_ID");
  const ve = checkId(id);
  if (ve) return fail(ve, 400, "BAD_ID");

  let created = false;
  try {
    // 2) 簡易レート制限（IPあたり1時間10回）
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "x";
    const rk = `rl:reg:${ip}`;
    const n = await redis.incr(rk);
    if (n === 1) await redis.expire(rk, 3600);
    if (n > 10) return fail("登録回数が多すぎます。1時間ほど待ってからお試しください", 429, "RATE_LIMIT");

    // 3) 原子的に重複排除して登録
    const token = crypto.randomUUID();
    const ok = await redis.hsetnx(`user:${id}`, "token", token);
    if (!ok) return fail("このIDは既に使われています", 409, "ID_TAKEN");
    created = true;
    await redis.hset(`user:${id}`, { total_likes: 0, is_banned: 0, created: Date.now() });

    return NextResponse.json({ id, token });
  } catch (e) {
    console.error("[register] failed:", e);
    // 途中で失敗した場合、半端なユーザーを残さない
    if (created) {
      try { await redis.del(`user:${id}`); } catch {}
    }
    const d = describeError(e);
    return fail(d.error, d.status, d.code);
  }
}
