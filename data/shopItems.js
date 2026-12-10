"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SHOP_ITEMS = void 0;
exports.SHOP_ITEMS = [
  {
    id: "badge_verified",
    name: "公式バッジ",
    description: "名前の横に青い認証マークが付く。本物かどうかは誰も確認しない。今日からあなたも公式を名乗れる。",
    price: 5,
    type: "badge",
    effectValue: "/badges/badge_1.png",
    isConsumable: false,
  },
  {
    id: "badge_rich",
    name: "成金バッジ",
    description: "金ピカの円マークで資産をアピール。いいねを積んだ者だけが付けられる、ちょっとイヤミな成功者の証。",
    price: 15,
    type: "badge",
    effectValue: "/badges/badge_2.png",
    isConsumable: false,
  },
  {
    id: "badge_poop",
    name: "うんこバッジ",
    description: "名前の横にうんこが鎮座する。運（ウン）がつくかは保証しないが、タイムラインでは確実に目立つ。",
    price: 1,
    type: "badge",
    effectValue: "/badges/badge_3.png",
    isConsumable: false,
  },
  {
    id: "badge_communism",
    name: "共産主義バッジ",
    description: "赤地に鎌とハンマー。同志よ、いいねは平等に分配されるべきである。ただし自分の分は除く。",
    price: 10, // ← 仮価格
    type: "badge",
    effectValue: "/badges/badge_4.png",
    isConsumable: false,
  },
  {
    id: "badge_gelball",
    name: "ジェルボールバッジ",
    description: "洗濯洗剤のジェルボール風バッジ。ぷるぷる輝いてタイムラインを洗浄する。絶対に食べないでね。",
    price: 10, // ← 仮価格
    type: "badge",
    effectValue: "/badges/badge_5.png",
    isConsumable: false,
  },
    {
        id: "life_extend",
        name: "延命措置",
        description: "次の投稿の寿命が +12時間 延びる（合計24時間）。",
        price: 30,
        type: "post_modifier",
        effectValue: { kind: "extend_life", value: 43200 },
        isConsumable: true,
    },
    // ▼ 新しい商品はこの上にコピペで追加 ▼
];
