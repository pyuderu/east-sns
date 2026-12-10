"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SHOP_ITEMS = void 0;
exports.SHOP_ITEMS = [
    {
        id: "nouveau_riche",
        name: "成金バッジ",
        description: "名前の横に 💰 が付く。見せつけたい人向け。",
        price: 50,
        type: "badge",
        effectValue: "💰",
        isConsumable: false,
    },
    {
        id: "rainbow_name",
        name: "虹色ネーム",
        description: "あなたのIDが虹色にゆらめく。",
        price: 100,
        type: "name_style",
        effectValue: "name-rainbow",
        isConsumable: false,
    },
    {
        id: "earthquake",
        name: "震度7",
        description: "全員のタイムラインを60秒間ガタガタ揺らす。",
        price: 20,
        type: "timeline_effect",
        effectValue: { cls: "fx-shake", seconds: 60 },
        isConsumable: true,
    },
    {
        id: "giant_text",
        name: "巨大文字の術",
        description: "次の投稿が巨大文字になる。",
        price: 15,
        type: "post_modifier",
        effectValue: { kind: "class", value: "post-giant" },
        isConsumable: true,
    },
    {
        id: "nyan_suffix",
        name: "猫化の呪い",
        description: "次の投稿の語尾に「にゃん🐱」が付く。",
        price: 10,
        type: "post_modifier",
        effectValue: { kind: "suffix", value: "にゃん🐱" },
        isConsumable: true,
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
