import { Redis } from "@upstash/redis";

// Vercel連携では UPSTASH_REDIS_REST_* または KV_REST_API_* が注入される
export const redis = new Redis({
  url: (process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL)!,
  token: (process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN)!,
  // "123" や "true" がテキストとして誤変換されないよう、常に生の文字列で扱う
  automaticDeserialization: false,
});

export const POST_TTL = 43200; // 12時間（秒）
export const COOLDOWN = 20; // 投稿間隔（秒）
