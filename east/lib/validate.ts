export const ID_RE = /^[a-z0-9\u3041-\u3096\u30A1-\u30FA\u30FC]{2,15}$/; // 小文字英数・ひらがな・カタカナ(ー含む)

export const RESERVED = new Set([
  "home", "setting", "settings", "admin", "login", "logout", "about", "terms",
  "privacy", "api", "east", "north", "south", "global", "timeline", "root",
  "system", "support", "help", "signup", "register", "user", "users", "me",
  "null", "undefined", "mute", "post", "posts", "like", "likes",
]);

export function checkId(id: string): string | null {
  if (!ID_RE.test(id))
    return "IDは2〜15文字の半角小文字英数字・ひらがな・カタカナのみ使えます";
  if (RESERVED.has(id)) return "このIDは使用できません";
  return null;
}
