/**
 * ショップの商品一覧。
 * このファイルの配列に、オブジェクトをコピペで追加するだけで商品が増えます。
 * 詳しいルールは、プロジェクト直下の SHOP_ITEM_MANUAL.md を参照してください。
 *
 * ※ 型は意図的にゆるくしてあります。書き間違いがあってもビルドは失敗せず、
 *   該当商品だけが無効になります。理由は  /api/shop/check  で確認できます。
 *
 * ※ id は公開後に変更しない／商品を削除しない（売るのをやめるなら hidden: true）。
 *   購入データ（Upstash の owned:ID / stock:ID / user:ID の eq_*）が id で保存されているためです。
 */
export type RawShopItem = {
  id: string; // 一意の英小文字・数字・_（後から変更しない）
  name: string; // 商品名（30文字以内）
  description: string; // 効果の説明（120文字以内）
  price: number; // 消費する累計いいね数（1以上の整数）
  type: string; // "badge" | "name_style" | "timeline_effect" | "post_modifier"
  effectValue: unknown; // typeごとに形が違う（マニュアル参照）
  isConsumable: boolean; // 使い切り(true) / 永続(false)
  hidden?: boolean; // true にするとショップから隠す（購入済みの効果は残る）
};

export const SHOP_ITEMS: RawShopItem[] = [
  // ================= 販売中（全7種） =================

  // ---- バッジ（購入すると自動で装備。名前の横に画像で表示される） ----
  {
    id: "badge_verified",
    name: "認証バッジ",
    description: "名前の横に、青い認証バッジが付く。",
    price: 10,
    type: "badge",
    effectValue: "/badges/badge_1.png",
    isConsumable: false,
  },
  {
    id: "badge_rich",
    name: "成金バッジ",
    description: "名前の横に、金ピカの円マークのバッジが付く。",
    price: 30,
    type: "badge",
    effectValue: "/badges/badge_2.png",
    isConsumable: false,
  },
  {
    id: "badge_poop",
    name: "うんこバッジ",
    description: "名前の横に、うんこが付く。",
    price: 2,
    type: "badge",
    effectValue: "/badges/badge_3.png",
    isConsumable: false,
  },
  {
    id: "badge_communist",
    name: "共産主義バッジ",
    description: "名前の横に、赤地に鎌と槌のバッジが付く。",
    price: 7,
    type: "badge",
    effectValue: "/badges/badge_4.png",
    isConsumable: false,
  },
  {
    id: "badge_gel",
    name: "ジェルボールバッジ",
    description: "名前の横に、つやつやのジェルボールが付く。",
    price: 7,
    type: "badge",
    effectValue: "/badges/badge_5.png",
    isConsumable: false,
  },

  // ---- 投稿強化（使い切り。購入すると「次の投稿」1件に自動で効く） ----
  {
    // ※ id は以前の「延命措置」と同じ。購入済みの在庫もそのまま使えます
    id: "life_extend",
    name: "次の投稿を24時間に変更",
    description: "次に投稿する1件が消えるまでの時間が、通常の12時間から24時間に延びる。",
    price: 20,
    type: "post_modifier",
    effectValue: { kind: "extend_life", value: 43200 }, // +12時間 → 合計24時間
    isConsumable: true,
  },
  {
    id: "pin_top_6h",
    name: "上部に6時間固定",
    description: "次に投稿する1件が、6時間のあいだタイムラインの最上部に固定表示される。",
    price: 20,
    type: "post_modifier",
    effectValue: { kind: "pin", value: 21600 }, // 6時間
    isConsumable: true,
  },

  // ================= 販売終了（hidden: true）=================
  // 過去のバージョンで売っていた商品。すでに購入した人の装備・在庫がそのまま使えるように残してあります。
  // （ショップには並びません。消さないでください）
  {
    id: "nouveau_riche",
    name: "成金バッジ（旧）",
    description: "名前の横に 💰 が付く。",
    price: 50,
    type: "badge",
    effectValue: "💰",
    isConsumable: false,
    hidden: true,
  },
  {
    id: "rainbow_name",
    name: "虹色ネーム",
    description: "あなたのIDが虹色にゆらめく。",
    price: 100,
    type: "name_style",
    effectValue: "name-rainbow",
    isConsumable: false,
    hidden: true,
  },
  {
    id: "earthquake",
    name: "震度7",
    description: "全員のタイムラインを60秒間ガタガタ揺らす。",
    price: 20,
    type: "timeline_effect",
    effectValue: { cls: "fx-shake", seconds: 60 },
    isConsumable: true,
    hidden: true,
  },
  {
    id: "giant_text",
    name: "巨大文字の術",
    description: "次の投稿が巨大文字になる。",
    price: 15,
    type: "post_modifier",
    effectValue: { kind: "class", value: "post-giant" },
    isConsumable: true,
    hidden: true,
  },
  {
    id: "nyan_suffix",
    name: "猫化の呪い",
    description: "次の投稿の語尾に「にゃん🐱」が付く。",
    price: 10,
    type: "post_modifier",
    effectValue: { kind: "suffix", value: "にゃん🐱" },
    isConsumable: true,
    hidden: true,
  },

  // ▼ 新しい商品はこの上にコピペで追加 ▼
];
