import { NextResponse } from "next/server";
import { redis } from "@/lib/redis";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const a = await auth(req);
  if (!a) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const [ttl, total] = await Promise.all([
    redis.ttl(`cooldown:${a.id}`),
    redis.hget<string>(`user:${a.id}`, "total_likes"),
  ]);
  return NextResponse.json({ id: a.id, total: Number(total ?? 0), banned: a.banned, cooldown: Math.max(0, ttl) });
}
