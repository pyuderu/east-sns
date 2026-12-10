"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.findItem = exports.REJECTED = exports.ITEMS = exports.SLOT_FIELD = exports.TYPE_LABEL = void 0;
const shopItems_1 = require("@/data/shopItems");
exports.TYPE_LABEL = {
    badge: "バッジ",
    name_style: "名前装飾",
    timeline_effect: "タイムライン演出",
    post_modifier: "次の投稿に効果",
};
// 装備できる種類 → user ハッシュのフィールド名
exports.SLOT_FIELD = { badge: "eq_badge", name_style: "eq_name_style" };
const CLASS_RE = /^[A-Za-z0-9_\-:/[\].%#! ]{1,120}$/;
const isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const isInt = (v, min, max) => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
// 1件を検証。OKなら正規化したShopItem、NGなら理由(string)を返す
function check(raw) {
    if (!isObj(raw))
        return "オブジェクトではありません";
    const { id, name, description, price, type, effectValue: ev, isConsumable, hidden } = raw;
    if (typeof id !== "string" || !/^[a-z0-9_]{1,40}$/.test(id))
        return "id は英小文字・数字・_ のみ（40文字以内）";
    if (typeof name !== "string" || !name.trim() || name.length > 30)
        return "name は1〜30文字";
    if (typeof description !== "string" || description.length > 120)
        return "description は120文字以内";
    if (!isInt(price, 1, 1000000))
        return "price は1以上の整数";
    if (typeof isConsumable !== "boolean")
        return "isConsumable は true / false";
    const base = { id, name: name.trim(), description, price, hidden: hidden === true };
    switch (type) {
        case "badge": {
            if (isConsumable)
                return "badge は isConsumable: false のみ対応";
            if (typeof ev !== "string" || !ev.trim() || ev.length > 16)
                return "badge の effectValue は絵文字などの短い文字列（16文字以内）";
            return { ...base, type: "badge", isConsumable: false, effectValue: ev.trim() };
        }
        case "name_style": {
            if (isConsumable)
                return "name_style は isConsumable: false のみ対応";
            if (typeof ev !== "string" || !CLASS_RE.test(ev))
                return "name_style の effectValue はCSSクラス名（文字列）";
            return { ...base, type: "name_style", isConsumable: false, effectValue: ev };
        }
        case "timeline_effect": {
            if (!isConsumable)
                return "timeline_effect は isConsumable: true のみ対応";
            if (!isObj(ev) || typeof ev.cls !== "string" || !CLASS_RE.test(ev.cls) || !isInt(ev.seconds, 5, 3600))
                return "timeline_effect の effectValue は { cls: クラス名, seconds: 5〜3600 }";
            return { ...base, type: "timeline_effect", isConsumable: true, effectValue: { cls: ev.cls, seconds: ev.seconds } };
        }
        case "post_modifier": {
            if (!isConsumable)
                return "post_modifier は isConsumable: true のみ対応";
            if (!isObj(ev))
                return "post_modifier の effectValue は { kind, value }";
            if (ev.kind === "class" && typeof ev.value === "string" && CLASS_RE.test(ev.value))
                return { ...base, type: "post_modifier", isConsumable: true, effectValue: { kind: "class", value: ev.value } };
            if (ev.kind === "suffix" && typeof ev.value === "string" && ev.value.length >= 1 && ev.value.length <= 20)
                return { ...base, type: "post_modifier", isConsumable: true, effectValue: { kind: "suffix", value: ev.value } };
            if (ev.kind === "extend_life" && isInt(ev.value, 60, 86400))
                return { ...base, type: "post_modifier", isConsumable: true, effectValue: { kind: "extend_life", value: ev.value } };
            return 'post_modifier の effectValue は { kind: "class"|"suffix"|"extend_life", value } の形式（値の範囲も確認）';
        }
        default:
            return `未対応の type です: ${String(type)}`;
    }
}
function build() {
    const items = [];
    const rejected = [];
    const seen = new Set();
    (Array.isArray(shopItems_1.SHOP_ITEMS) ? shopItems_1.SHOP_ITEMS : []).forEach((raw, i) => {
        const r = check(raw);
        const label = isObj(raw) && typeof raw.id === "string" ? raw.id : `${i + 1}番目`;
        if (typeof r === "string")
            rejected.push({ id: label, reason: r });
        else if (seen.has(r.id))
            rejected.push({ id: r.id, reason: "id が重複しています" });
        else {
            seen.add(r.id);
            items.push(r);
        }
    });
    return { items, rejected };
}
const built = build();
/** 検証を通った商品（hiddenも含む。購入済み効果の適用に必要なため） */
exports.ITEMS = built.items;
/** 設定ミスで無効になった商品と理由 */
exports.REJECTED = built.rejected;
if (exports.REJECTED.length && typeof window === "undefined") {
    console.warn("[shop] 無効な商品設定:", JSON.stringify(exports.REJECTED));
}
const findItem = (id) => id ? exports.ITEMS.find((i) => i.id === id) : undefined;
exports.findItem = findItem;
