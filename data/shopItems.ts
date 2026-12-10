/**
 * ショップの商品一覧。
 * このファイルの配列に、下のオブジェクトをコピペで追加するだけで商品が増えます。
 * 詳しいルールは、プロジェクト直下の SHOP_ITEM_MANUAL.md を参照してください。
 *
 * ※ 型は意図的にゆるくしてあります。書き間違いがあってもビルドは失敗せず、
 *   該当商品だけが無効になります。理由は  /api/shop/check  で確認できます。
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
  // いまは商品が登録されていません（ショップには「いま売っているものはありません」と表示されます）。
  //
  // 商品を追加するときは、下のコメントを外して書き換えるか、新しいオブジェクトを
  // 「▼ 新しい商品は...」の行の上にコピペしてください。
  //
  // {
  //   id: "nouveau_riche",
  //   name: "成金バッジ",
  //   description: "名前の横に 💰 が付く。",
  //   price: 50,
  //   type: "badge",
  //   effectValue: "💰",
  //   isConsumable: false,
  // },

  // ▼ 新しい商品はこの上にコピペで追加 ▼
];
