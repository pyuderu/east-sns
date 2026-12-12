import { NextResponse } from "next/server";
import { redis, describeError } from "@/lib/redis";
import { auth } from "@/lib/auth";
import { findItem, SLOT_FIELD, MAX_BADGES, type Slot } from "@/lib/shop";
import { saveBadgeIds } from "@/lib/equip";

export const dynamic = "force-dynamic";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/**
 * 所有しているバッジ／名前装飾の装備を変更する。
 *  ・バッジ:   { slot: "badge", itemIds: ["id1", "id2", ...] }  装備するバッジを「並び順ごと」まとめて指定（最大5個。空配列で全部外す）
 *              （旧形式 { slot: "badge", itemId: "id" | null } も受け付ける＝その1個だけ装備 / 全部外す）
 *  ・名前装飾: { slot: "name_style", itemId: "id" | null }
 */
export async function POST(req: Request) {
  try {
    const a = await auth(req);
    if (!a) return fail("認証エラー: IDまたはトークンが一致しません", 401);

    const body = await req.json().catch(() => ({}));
    const slot = body?.slot as Slot;
    if (slot !== "badge" && slot !== "name_style") return fail("slot が不正です", 400);

    if (slot === "badge") {
      let ids: unknown;
      if (Array.isArray(body?.itemIds)) ids = body.itemIds;
      else if (body?.itemId === null) ids = [];
      else if (typeof body?.itemId === "string") ids = [body.itemId];
      else return fail("itemIds が不正です", 400);

      const list = ids as unknown[];
      if (!list.every((x) => typeof x === "string")) return fail("itemIds が不正です", 400);
      const uniq = Array.from(new Set(list as string[]));
      if (uniq.length > MAX_BADGES) return fail(`バッジは最大${MAX_BADGES}個までです`, 400);
      if (uniq.some((id) => findItem(id)?.type !== "badge")) return fail("商品が見つからないか、バッジではありません", 400);

      if (uniq.length) {
        const p = redis.pipeline();
        uniq.forEach((id) => p.sismember(`owned:${a.id}`, id));
        const has = await p.exec<unknown[]>();
        if (has.some((h) => !Number(h))) return fail("所有していないバッジが含まれています", 403);
      }
      await saveBadgeIds(a.id, uniq);
      return NextResponse.json({ ok: true, badges: uniq });
    }

    const field = SLOT_FIELD[slot];
    if (body?.itemId === null) {
      await redis.hdel(`user:${a.id}`, field);
      return NextResponse.json({ ok: true });
    }
    const item = typeof body?.itemId === "string" ? findItem(body.itemId) : undefined;
    if (!item || item.type !== slot) return fail("商品が見つからないか、装備できない種類です", 400);
    const has = await redis.sismember(`owned:${a.id}`, item.id);
    if (!Number(has)) return fail("この商品は所有していません", 403);

    await redis.hset(`user:${a.id}`, { [field]: item.id });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[shop:equip] failed:", e);
    return fail(describeError(e).error, 500);
  }
}
