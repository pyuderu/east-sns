import { redis, asFields } from "./redis";
import { ID_RE } from "./validate";

export async function auth(req: Request) {
  const rawId = req.headers.get("x-user-id");
  const token = req.headers.get("x-user-token");
  if (!rawId || !token) return null;

  // 日本語IDはHTTPヘッダーに直接入れられないため、クライアントでURLエンコードして送る
  let id: string;
  try { id = decodeURIComponent(rawId); } catch { return null; }
  if (!ID_RE.test(id)) return null;

  const raw = await redis.hmget(`user:${id}`, "token", "is_banned");
  const u = asFields(raw, ["token", "is_banned"]);
  if (!u.token || u.token !== token) return null;
  return { id, banned: u.is_banned === "1" };
}
