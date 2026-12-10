// lib/badgeImage.ts として新規作成（場所は好みで可。import パスだけ合わせてください）

/** 画像バッジかどうか。/badges/ 配下の画像だけ許可（外部URLは不可＝安全） */
export const BADGE_IMAGE_RE = /^\/badges\/[a-z0-9_-]+\.(png|webp|svg)$/;

export const isBadgeImage = (v: string): boolean => BADGE_IMAGE_RE.test(v);

/** badge の effectValue が正しいか（絵文字なら16文字以内 / 画像パスなら形式チェック） */
export const isValidBadgeValue = (v: unknown): v is string =>
  typeof v === "string" &&
  v.length > 0 &&
  (isBadgeImage(v) ? v.length <= 64 : v.length <= 16);
