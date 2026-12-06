export const ID_RE = /^[a-z0-9\u3041-\u3096\u30A1-\u30FA\u30FC]{2,15}$/; // 小文字英数・ひらがな・カタカナ(ー含む)

export const RESERVED = new Set([
  "home", "setting", "settings", "admin", "login", "logout", "about", "terms",
  "privacy", "api", "east", "north", "south", "global", "timeline", "root",
  "system", "support", "help", "signup", "register", "user", "users", "me",
  "null", "undefined", "mute", "post", "posts", "like", "likes",
]);

export function checkId(id: string): string | null {
  const len = Array.from(id).length;
  if (len < 2 || len > 15)
    return `IDの文字数エラー: 2〜15文字で入力してください（現在${len}文字）`;
  if (/[A-Z]/.test(id))
    return "IDの文字種エラー: 大文字は使えません（英字は小文字a-zのみ）";
  if (!ID_RE.test(id))
    return "IDの文字種エラー: 使えるのは半角小文字英数字・ひらがな・カタカナのみです（漢字・記号・全角英数・空白は不可）";
  if (RESERVED.has(id))
    return "IDの予約語エラー: このIDはシステムで予約されているため使えません";
  return null;
}
