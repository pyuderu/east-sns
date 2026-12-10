import { NextResponse } from "next/server";
import { redis, describeError } from "@/lib/redis";
import { auth } from "@/lib/auth";
import { findItem, SLOT_FIELD, type Slot } from "@/lib/shop";

export const dynamic = "force-dynamic";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

// 所有しているバッジ／名前装飾の装備を切り替える。itemId が null なら外す
export async function POST(req: Request) {
  try {
    const a = await auth(req);
    if (!a) return fail("認証エラー: IDまたはトークンが一致しません", 401);

    const body = await req.json().catch(() => ({}));
    const slot = body?.slot as Slot;
    if (slot !== "badge" && slot !== "name_style") return fail("slot が不正です", 400);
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
