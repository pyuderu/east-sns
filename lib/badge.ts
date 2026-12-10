// バッジの表示値の判定（クライアント・サーバー両方から使える純粋な関数）
// バッジの effectValue は次のどちらか:
//   ・画像パス  例: "/badges/badge_1.png"（public/badges 以下の画像）
//   ・絵文字など短い文字列  例: "💰"（過去の商品との互換のため）

export const BADGE_IMG_RE = /^\/badges\/[A-Za-z0-9_-]{1,40}\.(png|webp|gif|svg)$/;

export const isBadgeImage = (v: string) => BADGE_IMG_RE.test(v);
