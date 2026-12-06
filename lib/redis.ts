import { Redis } from "@upstash/redis";

export const POST_TTL = 43200; // 12時間（秒）
export const COOLDOWN = 20; // 投稿間隔（秒）

export class DbConfigError extends Error {}

// 空文字・前後の空白・引用符つきの値も「未設定」として扱うためのヘルパー
const clean = (v?: string) => (v ?? "").trim().replace(/^["']|["']$/g, "");
const pick = (...names: string[]) => {
  for (const n of names) {
    const v = clean(process.env[n]);
    if (v) return v; // ?? ではなく || 相当：空文字なら次の候補へ
  }
  return "";
};

let client: Redis | null = null;

// 実際に使う瞬間まで接続を作らない（ビルド時や未設定時に落ちない）
function getClient(): Redis {
  if (client) return client;
  const url = pick("UPSTASH_REDIS_REST_URL", "KV_REST_API_URL");
  const token = pick("UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_TOKEN");
  if (!url || !token) {
    throw new DbConfigError(
      "DB接続エラー: Upstash Redisの環境変数が見つかりません。VercelのStorageでこのプロジェクトにConnectし、再デプロイしてください"
    );
  }
  if (!/^https?:\/\//.test(url)) {
    throw new DbConfigError(
      "DB接続エラー: REDIS接続URLの形式が不正です（https://〜 のREST URLが必要です）"
    );
  }
  client = new Redis({
    url,
    token,
    // "123" や "true" がテキストとして誤変換されないよう、常に生の文字列で扱う
    automaticDeserialization: false,
  });
  return client;
}

// 既存コードは `redis.xxx()` のまま使える遅延プロキシ
export const redis = new Proxy({} as Redis, {
  get(_t, prop) {
    const c = getClient();
    const v = (c as unknown as Record<string | symbol, unknown>)[prop];
    return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(c) : v;
  },
});

// 例外 → 画面に出せる具体的な理由
export function describeError(e: unknown): { status: number; code: string; error: string } {
  const msg = e instanceof Error ? e.message : String(e);
  if (e instanceof DbConfigError) return { status: 500, code: "DB_CONFIG", error: msg };
  if (/WRONGPASS|NOAUTH|Unauthorized|invalid token|forbidden/i.test(msg))
    return { status: 500, code: "DB_AUTH", error: "DB認証エラー: Redisのトークンが不正です。環境変数を確認してください" };
  if (/fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|network|Invalid URL/i.test(msg))
    return { status: 500, code: "DB_CONNECT", error: "DB接続エラー: Redisに接続できません。URLを確認してください" };
  return { status: 500, code: "DB_ERROR", error: `DBエラー: ${msg}` };
}
