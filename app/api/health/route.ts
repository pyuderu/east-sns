import { NextResponse } from "next/server";
import { redis, describeError } from "@/lib/redis";

export const dynamic = "force-dynamic";

// 診断用: https://<your-app>/api/health を開くと接続状態が分かる（値そのものは返さない）
export async function GET() {
  const env = {
    UPSTASH_REDIS_REST_URL: !!process.env.UPSTASH_REDIS_REST_URL?.trim(),
    UPSTASH_REDIS_REST_TOKEN: !!process.env.UPSTASH_REDIS_REST_TOKEN?.trim(),
    KV_REST_API_URL: !!process.env.KV_REST_API_URL?.trim(),
    KV_REST_API_TOKEN: !!process.env.KV_REST_API_TOKEN?.trim(),
  };
  try {
    await redis.ping();
    return NextResponse.json({ ok: true, env });
  } catch (e) {
    const d = describeError(e);
    return NextResponse.json({ ok: false, env, error: d.error, code: d.code }, { status: 500 });
  }
}
