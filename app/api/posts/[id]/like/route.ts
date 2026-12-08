import { NextResponse } from "next/server";
import { redis, describeError } from "@/lib/redis";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";
const err = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const a = await auth(req);
    if (!a) return err("認証エラー: IDまたはトークンが一致しません", 401);
    if (a.banned) return err("凍結されています", 403);

    const pid = params.id;
    if (!/^[a-z0-9]{1,40}$/.test(pid)) return err("不正なIDです", 400);
    const pk = `post:${pid}`;

    const author = await redis.hget<string>(pk, "author");
    if (!author) return err("投稿が見つかりません", 404);
    if (author === a.id) return err("自分の投稿にはいいねできません", 400);

    const ttl = await redis.ttl(pk);
    if (ttl <= 0) return err("投稿が見つかりません", 404);

    // 1投稿1アカウント1回（SADDの戻り値で判定）
    const added = await redis.sadd(`likes:${pid}`, a.id);
    if (!added) return err("既にいいね済みです", 409);

    const p = redis.pipeline();
    p.expire(`likes:${pid}`, ttl); // 投稿と同時に消える
    p.hincrby(pk, "likes", 1);
    p.hincrby(`user:${author}`, "total_likes", 1); // 永続の累計
    await p.exec();
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[like] failed:", e);
    return err(describeError(e).error, 500);
  }
}
