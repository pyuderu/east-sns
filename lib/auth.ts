import { redis } from "./redis";
import { ID_RE } from "./validate";

export async function auth(req: Request) {
  const id = req.headers.get("x-user-id");
  const token = req.headers.get("x-user-token");
  if (!id || !token || !ID_RE.test(id)) return null;
  const u = await redis.hmget<{ token: string | null; is_banned: string | null }>(
    `user:${id}`, "token", "is_banned"
  );
  if (!u || u.token !== token) return null;
  return { id, banned: u.is_banned === "1" };
}
