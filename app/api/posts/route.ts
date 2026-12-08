import { NextResponse } from "next/server";
import { redis, POST_TTL, COOLDOWN, asRecord, describeError } from "@/lib/redis";
import { auth } from "@/lib/auth";

// GETはreq.urlを読むため動的。誤ってビルド時に静的化されないよう明示しておく
export const dynamic = "force-dynamic";

const err = (error: string, status: number, extra = {}) =>
  NextResponse.json({ error, ...extra }, { status });
const dbErr = (e: unknown) => {
  const d = describeError(e);
  return err(d.error, d.status, { code: d.code });
};

// ---- 公開タイムラインのキャッシュ（Redis使用量の削減） ----
// 1) CDN: 全員同じURL・同じ内容なので10秒共有キャッシュ
// 2) 関数インスタンス内: CDNを通らなかった場合の保険（5秒）
const CDN_CACHE = "public, s-maxage=10";
const MEMO_MS = 5000;
let memo: { at: number; body: { posts: unknown[] } } | null = null;

// ---- タイムライン取得（誰にでも同じ内容。いいね済み判定は端末側で管理） ----
export async function GET(req: Request) {
  try {
    const now = Date.now();
    // ?v=... が付いている = 自分の投稿直後などの「最新が欲しい」リクエスト
    const fresh = new URL(req.url).searchParams.has("v");
    const headers = { "Cache-Control": fresh ? "no-store" : CDN_CACHE };

    if (!fresh && memo && now - memo.at < MEMO_MS) {
      return NextResponse.json(memo.body, { headers });
    }

    const reply = (posts: unknown[]) => {
      const body = { posts };
      memo = { at: now, body };
      return NextResponse.json(body, { headers });
    };

    // 期限切れの掃除はここではしない（投稿時に実施）。
    // 期限切れ投稿はハッシュ自体がTTLで消えているので、下で検出して除外する
    const ids = await redis.zrange<string[]>("timeline", 0, 99, { rev: true });
    if (!ids.length) return reply([]);

    const p = redis.pipeline();
    ids.forEach((i) => p.hgetall(`post:${i}`));
    const raw = await p.exec<unknown[]>();

    const live: { id: string; h: Record<string, string> }[] = [];
    const dead: string[] = [];
    ids.forEach((id, i) => {
      const h = asRecord(raw[i]);
      if (h && h.author) live.push({ id, h });
      else dead.push(id); // TTLで消えた投稿
    });
    if (dead.length) await redis.zrem("timeline", ...dead);
    if (!live.length) return reply([]);

    const authors = Array.from(new Set(live.map((x) => x.h.author)));
    const q = redis.pipeline();
    authors.forEach((a) => q.hget(`user:${a}`, "total_likes"));
    const r = await q.exec<(string | number | null)[]>();

    const totals: Record<string, number> = {};
    authors.forEach((a, i) => (totals[a] = Number(r[i] ?? 0)));

    const cutoff = now - POST_TTL * 1000;
    const posts = live
      .map((x) => ({
        id: x.id,
        author: x.h.author,
        text: x.h.text ?? "",
        created: Number(x.h.created),
        likes: Number(x.h.likes ?? 0),
        total: totals[x.h.author] ?? 0,
      }))
      .filter((x) => x.created > cutoff);

    return reply(posts);
  } catch (e) {
    console.error("[posts:GET] failed:", e);
    return dbErr(e);
  }
}

// ---- 投稿 ----
export async function POST(req: Request) {
  try {
    const a = await auth(req);
    if (!a) return err("認証エラー: IDまたはトークンが一致しません", 401, { code: "UNAUTHORIZED" });
    if (a.banned) return err("このアカウントは凍結されています", 403, { banned: true });

    const body = await req.json().catch(() => ({}));
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    const len = Array.from(text).length;
    if (len < 1 || len > 280) return err("1〜280文字で入力してください", 400);

    // 20秒クールダウン（SET NX EX で原子的に判定）
    const ok = await redis.set(`cooldown:${a.id}`, "1", { nx: true, ex: COOLDOWN });
    if (!ok) {
      const ttl = await redis.ttl(`cooldown:${a.id}`);
      return err("投稿間隔が短すぎます", 429, { retryAfter: Math.max(1, ttl) });
    }

    // Bot検知：直近6件のタイムスタンプがほぼ等間隔なら自動BAN
    const now = Date.now();
    const k = `ts:${a.id}`;
    await redis.lpush(k, String(now));
    await redis.ltrim(k, 0, 5);
    await redis.expire(k, 86400);
    const ts = (await redis.lrange<string>(k, 0, 5)).map(Number);
    if (ts.length >= 6) {
      const d = ts.slice(0, -1).map((t, i) => t - ts[i + 1]);
      const mean = d.reduce((s, x) => s + x, 0) / d.length;
      if (d.every((x) => Math.abs(x - mean) <= 500)) {
        await redis.hset(`user:${a.id}`, { is_banned: 1 });
        return err("Bot的な挙動を検知したため凍結されました", 403, { banned: true });
      }
    }

    const pid = now.toString(36) + crypto.randomUUID().slice(0, 6).replace(/-/g, "");
    const pk = `post:${pid}`;
    const p = redis.pipeline();
    p.hset(pk, { author: a.id, text, created: now, likes: 0 });
    p.expire(pk, POST_TTL); // 12時間で自動消滅
    p.zadd("timeline", { score: now, member: pid });
    p.zremrangebyscore("timeline", 0, now - POST_TTL * 1000); // 掃除は書き込み時だけ
    await p.exec();

    memo = null; // このインスタンスの短期キャッシュを破棄
    return NextResponse.json({ ok: true, cooldown: COOLDOWN });
  } catch (e) {
    console.error("[posts:POST] failed:", e);
    return dbErr(e);
  }
}
