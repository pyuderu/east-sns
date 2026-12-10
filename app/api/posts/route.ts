import { NextResponse } from "next/server";
import { redis, POST_TTL, MAX_POST_LIFE, COOLDOWN, asRecord, asFields, describeError } from "@/lib/redis";
import { auth } from "@/lib/auth";
import { ITEMS, findItem } from "@/lib/shop";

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

type Fx = { cls: string; until: number; name: string; by: string } | null;
let memo: { at: number; body: { posts: unknown[]; fx: Fx } } | null = null;

// 発動中のタイムライン演出（ショップ）を取り出す。期限切れ・壊れた値は null
function parseFx(raw: unknown, now: number): Fx {
  if (typeof raw !== "string") return null;
  try {
    const j = JSON.parse(raw);
    if (j && typeof j.cls === "string" && typeof j.until === "number" && j.until > now)
      return { cls: j.cls, until: j.until, name: String(j.name ?? ""), by: String(j.by ?? "") };
  } catch {}
  return null;
}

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

    // 期限切れの掃除はここではしない（投稿時に実施）。
    // 期限切れ投稿はハッシュ自体がTTLで消えているので、下で検出して除外する
    const [ids, fxRaw] = await Promise.all([
      redis.zrange<string[]>("timeline", 0, 99, { rev: true }),
      redis.get<string>("fx:current"),
    ]);
    const fx = parseFx(fxRaw, now);

    const reply = (posts: unknown[]) => {
      const body = { posts, fx };
      memo = { at: now, body };
      return NextResponse.json(body, { headers });
    };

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

    const posts = live
      .map((x) => {
        const created = Number(x.h.created);
        // 寿命延長された投稿は expires を持つ。古い投稿は created + 12時間
        const expires = Number(x.h.expires) || created + POST_TTL * 1000;
        return {
          id: x.id,
          author: x.h.author,
          text: x.h.text ?? "",
          created,
          expires,
          likes: Number(x.h.likes ?? 0),
          total: totals[x.h.author] ?? 0,
          badge: x.h.badge ?? "", // 投稿時点で装備していたバッジ
          nstyle: x.h.nstyle ?? "", // 名前装飾のCSSクラス
          pclass: x.h.pclass ?? "", // 投稿文のCSSクラス
        };
      })
      .filter((x) => x.expires > now);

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

    // ---- ショップ効果：装備中の見た目と、使い切りアイテムの在庫を読む ----
    const [eqRaw, stockRaw] = await Promise.all([
      redis.hmget(`user:${a.id}`, "eq_badge", "eq_name_style"),
      redis.hgetall(`stock:${a.id}`),
    ]);
    const eq = asFields(eqRaw, ["eq_badge", "eq_name_style"]);
    const stock = asRecord(stockRaw) ?? {};

    const bItem = findItem(eq.eq_badge);
    const badge = bItem?.type === "badge" ? bItem.effectValue : "";
    const nItem = findItem(eq.eq_name_style);
    const nstyle = nItem?.type === "name_style" ? nItem.effectValue : "";

    // 在庫のある post_modifier を「商品設定の並び順」で1個ずつ全て適用する
    let finalText = text;
    const classes: string[] = [];
    let extra = 0;
    const used: string[] = [];
    for (const it of ITEMS) {
      if (it.type !== "post_modifier" || !(Number(stock[it.id]) >= 1)) continue;
      const e = it.effectValue;
      if (e.kind === "class") classes.push(e.value);
      else if (e.kind === "suffix") finalText += e.value;
      else extra += e.value;
      used.push(it.id);
    }
    const life = Math.min(POST_TTL + extra, MAX_POST_LIFE); // 寿命（秒）

    const pid = now.toString(36) + crypto.randomUUID().slice(0, 6).replace(/-/g, "");
    const pk = `post:${pid}`;
    const fields: Record<string, string | number> = {
      author: a.id,
      text: finalText,
      created: now,
      expires: now + life * 1000,
      likes: 0,
    };
    if (badge) fields.badge = badge;
    if (nstyle) fields.nstyle = nstyle;
    if (classes.length) fields.pclass = classes.join(" ");

    const p = redis.pipeline();
    p.hset(pk, fields);
    p.expire(pk, life); // 通常12時間で自動消滅（延命アイテムで最大36時間）
    p.zadd("timeline", { score: now, member: pid });
    p.zremrangebyscore("timeline", 0, now - MAX_POST_LIFE * 1000); // 掃除は書き込み時だけ
    used.forEach((id) => p.hincrby(`stock:${a.id}`, id, -1)); // 使った分だけ在庫を減らす
    await p.exec();

    memo = null; // このインスタンスの短期キャッシュを破棄
    return NextResponse.json({ ok: true, cooldown: COOLDOWN });
  } catch (e) {
    console.error("[posts:POST] failed:", e);
    return dbErr(e);
  }
}
