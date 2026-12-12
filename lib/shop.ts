import { SHOP_ITEMS } from "@/data/shopItems";
import { isBadgeImage } from "@/lib/badge";

export type PostModifierEffect =
  | { kind: "class"; value: string } // 投稿文にCSSクラスを付ける
  | { kind: "suffix"; value: string } // 投稿の末尾に文字を足す
  | { kind: "extend_life"; value: number } // 投稿の寿命を延ばす（秒）
  | { kind: "pin"; value: number }; // 投稿をタイムライン最上部に固定する（秒）

type Base = { id: string; name: string; description: string; price: number; hidden: boolean };
export type ShopItem =
  | (Base & { type: "badge"; isConsumable: false; effectValue: string })
  | (Base & { type: "name_style"; isConsumable: false; effectValue: string })
  | (Base & { type: "timeline_effect"; isConsumable: true; effectValue: { cls: string; seconds: number } })
  | (Base & { type: "post_modifier"; isConsumable: true; effectValue: PostModifierEffect });

export const TYPE_LABEL: Record<ShopItem["type"], string> = {
  badge: "バッジ",
  name_style: "名前装飾",
  timeline_effect: "タイムライン演出",
  post_modifier: "次の投稿に効果",
};

// 装備できる種類 → user ハッシュのフィールド名
export const SLOT_FIELD = { badge: "eq_badge", name_style: "eq_name_style" } as const;
export type Slot = keyof typeof SLOT_FIELD;

const CLASS_RE = /^[A-Za-z0-9_\-:/[\].%#! ]{1,120}$/;
const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

// 1件を検証。OKなら正規化したShopItem、NGなら理由(string)を返す
function check(raw: unknown): ShopItem | string {
  if (!isObj(raw)) return "オブジェクトではありません";
  const { id, name, description, price, type, effectValue: ev, isConsumable, hidden } = raw;

  if (typeof id !== "string" || !/^[a-z0-9_]{1,40}$/.test(id)) return "id は英小文字・数字・_ のみ（40文字以内）";
  if (typeof name !== "string" || !name.trim() || name.length > 30) return "name は1〜30文字";
  if (typeof description !== "string" || description.length > 120) return "description は120文字以内";
  if (!isInt(price, 1, 1_000_000)) return "price は1以上の整数";
  if (typeof isConsumable !== "boolean") return "isConsumable は true / false";
  const base = { id, name: name.trim(), description, price, hidden: hidden === true };

  switch (type) {
    case "badge": {
      if (isConsumable) return "badge は isConsumable: false のみ対応";
      if (typeof ev !== "string" || !ev.trim()) return "badge の effectValue は画像パス（例 /badges/badge_1.png）か絵文字";
      const bv = ev.trim();
      if (bv.startsWith("/")) {
        if (!isBadgeImage(bv)) return "badge の画像パスは /badges/ファイル名.png の形式（英数字・_・-、png/webp/gif/svg）";
      } else if (bv.length > 16) return "badge の effectValue は画像パスか、絵文字などの短い文字列（16文字以内）";
      return { ...base, type: "badge", isConsumable: false, effectValue: bv };
    }
    case "name_style": {
      if (isConsumable) return "name_style は isConsumable: false のみ対応";
      if (typeof ev !== "string" || !CLASS_RE.test(ev)) return "name_style の effectValue はCSSクラス名（文字列）";
      return { ...base, type: "name_style", isConsumable: false, effectValue: ev };
    }
    case "timeline_effect": {
      if (!isConsumable) return "timeline_effect は isConsumable: true のみ対応";
      if (!isObj(ev) || typeof ev.cls !== "string" || !CLASS_RE.test(ev.cls) || !isInt(ev.seconds, 5, 3600))
        return "timeline_effect の effectValue は { cls: クラス名, seconds: 5〜3600 }";
      return { ...base, type: "timeline_effect", isConsumable: true, effectValue: { cls: ev.cls, seconds: ev.seconds } };
    }
    case "post_modifier": {
      if (!isConsumable) return "post_modifier は isConsumable: true のみ対応";
      if (!isObj(ev)) return "post_modifier の effectValue は { kind, value }";
      if (ev.kind === "class" && typeof ev.value === "string" && CLASS_RE.test(ev.value))
        return { ...base, type: "post_modifier", isConsumable: true, effectValue: { kind: "class", value: ev.value } };
      if (ev.kind === "suffix" && typeof ev.value === "string" && ev.value.length >= 1 && ev.value.length <= 20)
        return { ...base, type: "post_modifier", isConsumable: true, effectValue: { kind: "suffix", value: ev.value } };
      if (ev.kind === "extend_life" && isInt(ev.value, 60, 86400))
        return { ...base, type: "post_modifier", isConsumable: true, effectValue: { kind: "extend_life", value: ev.value } };
      if (ev.kind === "pin" && isInt(ev.value, 60, 86400))
        return { ...base, type: "post_modifier", isConsumable: true, effectValue: { kind: "pin", value: ev.value } };
      return 'post_modifier の effectValue は { kind: "class"|"suffix"|"extend_life"|"pin", value } の形式（値の範囲も確認）';
    }
    default:
      return `未対応の type です: ${String(type)}`;
  }
}

function build() {
  const items: ShopItem[] = [];
  const rejected: { id: string; reason: string }[] = [];
  const seen = new Set<string>();
  (Array.isArray(SHOP_ITEMS) ? SHOP_ITEMS : []).forEach((raw, i) => {
    const r = check(raw);
    const label = isObj(raw) && typeof raw.id === "string" ? raw.id : `${i + 1}番目`;
    if (typeof r === "string") rejected.push({ id: label, reason: r });
    else if (seen.has(r.id)) rejected.push({ id: r.id, reason: "id が重複しています" });
    else { seen.add(r.id); items.push(r); }
  });
  return { items, rejected };
}

const built = build();
/** 検証を通った商品（hiddenも含む。購入済み効果の適用に必要なため） */
export const ITEMS: ShopItem[] = built.items;
/** 設定ミスで無効になった商品と理由 */
export const REJECTED = built.rejected;
if (REJECTED.length && typeof window === "undefined") {
  console.warn("[shop] 無効な商品設定:", JSON.stringify(REJECTED));
}

export const findItem = (id: string | null | undefined) =>
  id ? ITEMS.find((i) => i.id === id) : undefined;

// ---------------------------------------------------------------
// 複数バッジの装備（最大 MAX_BADGES 個）
//   user:ID の eq_badges = "badge_a,badge_b,..."（装備順）
//   旧データ互換: eq_badges が無いユーザーは、従来の eq_badge（1個）を読む。
//   保存時は eq_badge にも先頭の1個を同期して書く（旧バージョンに戻しても壊れない）。
// ---------------------------------------------------------------
export const MAX_BADGES = 5;

/** user ハッシュの eq_badges（新）/ eq_badge（旧）から、装備中バッジの商品idを返す（存在しないid・重複は除外） */
export function readEquippedBadgeIds(f: { eq_badges?: string | null; eq_badge?: string | null }): string[] {
  // eq_badges が存在すれば（空文字＝全部外した状態でも）それを優先。無ければ旧フィールド
  const raw = f.eq_badges !== null && f.eq_badges !== undefined ? f.eq_badges : f.eq_badge ?? "";
  const out: string[] = [];
  for (const id of raw.split(",").map((s) => s.trim())) {
    if (!id || out.includes(id)) continue;
    if (findItem(id)?.type === "badge") out.push(id);
    if (out.length >= MAX_BADGES) break;
  }
  return out;
}

/** 商品idの配列 → 表示用の値（画像パス or 絵文字）の配列 */
export function badgeValuesOf(ids: string[]): string[] {
  const out: string[] = [];
  for (const id of ids) {
    const it = findItem(id);
    if (it?.type === "badge") out.push(it.effectValue);
  }
  return out;
}
