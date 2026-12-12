import { NextResponse } from "next/server";
import { redis, asFields, describeError } from "@/lib/redis";
import { auth } from "@/lib/auth";
import { findItem, SLOT_FIELD, readEquippedBadgeIds, MAX_BADGES } from "@/lib/shop";
import { saveBadgeIds } from "@/lib/equip";

export const dynamic = "force-dynamic";

const fail = (error: string, status: number, code?: string) =>
  NextResponse.json({ error, code }, { status });

/**
 * 残高チェック → 減算 → 付与 を Lua スクリプトで「1つの不可分な処理」として実行する。
 * （チェックと減算の間に他の処理が割り込めないので、二重購入や残高マイナスが起きない）
 *
 * KEYS[1]=user:{id}  KEYS[2]=owned:{id}  KEYS[3]=stock:{id}  KEYS[4]=fx:current
 * ARGV: 1=価格 2=商品id 3=mode(perm|stock|fx) 4=fxのJSON 5=fx秒数 6=装備フィールド名（"-"で無し）
 * 戻り値: {1, 残高}=成功 / {0, 残高}=残高不足 / {2, 残高}=所有済み
 */
const SCRIPT = `
local price = tonumber(ARGV[1])
local bal = tonumber(redis.call('HGET', KEYS[1], 'total_likes') or '0') or 0
if bal < price then return {0, bal} end
local mode = ARGV[3]
if mode == 'perm' and redis.call('SISMEMBER', KEYS[2], ARGV[2]) == 1 then return {2, bal} end
local nb = redis.call('HINCRBY', KEYS[1], 'total_likes', -price)
if mode == 'perm' then
  redis.call('SADD', KEYS[2], ARGV[2])
  if ARGV[6] ~= '-' then redis.call('HSET', KEYS[1], ARGV[6], ARGV[2]) end
elseif mode == 'stock' then
  redis.call('HINCRBY', KEYS[3], ARGV[2], 1)
elseif mode == 'fx' then
  redis.call('SET', KEYS[4], ARGV[4], 'EX', tonumber(ARGV[5]))
end
return {1, nb}
`;

export async function POST(req: Request) {
  try {
    const a = await auth(req);
    if (!a) return fail("認証エラー: IDまたはトークンが一致しません", 401, "UNAUTHORIZED");
    if (a.banned) return fail("凍結されているため購入できません", 403);

    const body = await req.json().catch(() => ({}));
    const item = typeof body?.itemId === "string" ? findItem(body.itemId) : undefined;
    if (!item || item.hidden) return fail("商品が見つかりません", 404);

    let mode: "perm" | "stock" | "fx";
    let equipField = "-";
    let fxJson = "-";
    let fxSec = 0;
    switch (item.type) {
      case "badge":
        mode = "perm"; // 装備は購入後に別処理（最大5個・空きがあれば自動で装備）
        break;
      case "name_style":
        mode = "perm";
        equipField = SLOT_FIELD[item.type]; // 買ったら自動で装備
        break;
      case "post_modifier":
        mode = "stock";
        break;
      case "timeline_effect":
        mode = "fx";
        fxSec = item.effectValue.seconds;
        fxJson = JSON.stringify({
          cls: item.effectValue.cls,
          until: Date.now() + fxSec * 1000,
          name: item.name,
          by: a.id,
        });
        break;
    }

    const res = await redis.eval(
      SCRIPT,
      [`user:${a.id}`, `owned:${a.id}`, `stock:${a.id}`, "fx:current"],
      [String(item.price), item.id, mode, fxJson, String(fxSec), equipField]
    );
    const [code, balance] = Array.isArray(res) ? res.map(Number) : [NaN, NaN];

    if (code === 1) {
      let equipped = false;
      if (item.type === "badge") {
        // 空き枠（最大5個）があれば自動で装備。満杯なら所有だけ（持ち物から付け替えられる）
        const f = await redis.hmget(`user:${a.id}`, "eq_badge", "eq_badges");
        const cur = readEquippedBadgeIds(asFields(f, ["eq_badge", "eq_badges"]));
        if (!cur.includes(item.id) && cur.length < MAX_BADGES) {
          await saveBadgeIds(a.id, [...cur, item.id]);
          equipped = true;
        }
      } else if (item.type === "name_style") equipped = true;
      return NextResponse.json({ ok: true, balance, equipped });
    }
    if (code === 0) return fail(`いいねが足りません（所持 ${balance} / 必要 ${item.price}）`, 400, "INSUFFICIENT");
    if (code === 2) return fail("すでに所有しています", 409, "OWNED");
    return fail("購入処理の結果を解釈できませんでした", 500, "BAD_RESULT");
  } catch (e) {
    console.error("[shop:buy] failed:", e);
    const d = describeError(e);
    return fail(d.error, d.status, d.code);
  }
}
