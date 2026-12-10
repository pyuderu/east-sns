"use client";
import { useCallback, useEffect, useState } from "react";
import { useStore, authHeaders } from "@/components/Store";
import AccountForm from "@/components/AccountForm";
import Badge from "@/components/Badge";
import { ITEMS } from "@/lib/shop";

// 「いいね済み」はサーバーに毎回問い合わせず、端末(アカウント単位)に記録する
type Post = {
  id: string; author: string; text: string; created: number; expires: number;
  likes: number; total: number; badge: string; nstyle: string; pclass: string;
  pinned: number; // 固定表示の終了時刻(ms)。0 = 固定されていない
};
type Fx = { cls: string; until: number; name: string; by: string } | null;
const POLL_MS = 30000; // 自動更新間隔（表示中のタブのみ）
const BASE_LIFE_H = 12; // 通常の寿命（時間）。サーバーの POST_TTL と合わせる
const MAX_LIFE_H = 36; // 延長しても超えない上限（時間）。サーバーの MAX_POST_LIFE と合わせる

const likedKey = (acct: string) => `east_liked:${acct}`;
function readLiked(acct: string): string[] {
  try { const v = JSON.parse(localStorage.getItem(likedKey(acct)) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}
function writeLiked(acct: string, ids: string[]) {
  try { localStorage.setItem(likedKey(acct), JSON.stringify(ids)); } catch {}
}

function remain(expires: number, now: number) {
  const m = Math.max(0, Math.floor((expires - now) / 60000));
  return m >= 60 ? `残り ${Math.floor(m / 60)}時間${m % 60}分` : `残り ${m}分`;
}

// HTMLの500ページ等が返ってもクラッシュしないよう安全にJSON化
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function readJson(r: Response): Promise<any | null> {
  const t = await r.text();
  try { return JSON.parse(t); } catch { return null; }
}
const NET_ERR = "通信エラー: サーバーに接続できませんでした";
const srvErr = (r: Response) => `サーバーエラー（HTTP ${r.status}）: 詳細はVercelのLogsと /api/health を確認してください`;

export default function Home() {
  const { ready, active, mutes, mute } = useStore();
  const [posts, setPosts] = useState<Post[]>([]);
  const [fx, setFx] = useState<Fx>(null); // ショップの全体演出
  const [stock, setStock] = useState<Record<string, number>>({}); // 次の投稿に適用される使い切りアイテム
  const [liked, setLiked] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [msg, setMsg] = useState("");
  const [banned, setBanned] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pollKey, setPollKey] = useState(0);

  // fresh=true: CDNキャッシュを避けて最新を取る（自分の投稿直後など）
  const load = useCallback(async (fresh = false) => {
    try {
      const r = await fetch(`/api/posts${fresh ? `?v=${Date.now()}` : ""}`, { cache: "no-store" });
      const j = await readJson(r);
      if (r.ok && j) { setPosts(j.posts); setFx(j.fx ?? null); }
      else setMsg(j?.error ?? srvErr(r));
    } catch { setMsg(NET_ERR); }
  }, []);

  // 初回読み込み（タイムラインは全員共通なのでアカウント切替では再取得しない）
  useEffect(() => {
    // ショップで演出を買った直後は、キャッシュを避けて最新を取る
    let f = false;
    try { f = sessionStorage.getItem("east_fresh") === "1"; sessionStorage.removeItem("east_fresh"); } catch {}
    load(f);
  }, [load]);

  // 定期更新：タブが見えている時だけ。非表示から戻ったら（間が空いていれば）即更新
  useEffect(() => {
    let last = Date.now();
    const run = () => { last = Date.now(); load(); };
    const t = setInterval(() => { if (document.visibilityState === "visible") run(); }, POLL_MS);
    const onVis = () => { if (document.visibilityState === "visible" && Date.now() - last > POLL_MS) run(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
  }, [load, pollKey]);

  // 残り時間表示用の時計（Redisには触れない）。タブ非表示中は更新しない
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") setNow(Date.now()); }, 1000);
    return () => clearInterval(t);
  }, []);

  // アカウント切替時：いいね済みの記録を読み込み、アカウント状態を確認
  useEffect(() => {
    setBanned(false); setMsg(""); setUntil(0); setStock({});
    setLiked(active ? readLiked(active.id) : []);
    if (!active) return;
    let alive = true;
    (async () => {
      try {
        const r = await fetch("/api/me", { headers: authHeaders(active), cache: "no-store" });
        const j = await readJson(r);
        if (!alive) return;
        if (r.status === 401) return setMsg("認証エラー: このブラウザのトークンがサーバーの登録と一致しません（設定から削除して作り直してください）");
        if (!r.ok || !j) return setMsg(j?.error ?? srvErr(r));
        setBanned(!!j.banned);
        setUntil(Date.now() + (j.cooldown ?? 0) * 1000);
        setStock(j.stock ?? {});
      } catch { if (alive) setMsg(NET_ERR); }
    })();
    return () => { alive = false; };
  }, [active?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // 消えた投稿のIDを記録から掃除（localStorageの肥大化防止）
  useEffect(() => {
    if (!active || posts.length === 0) return;
    const ids = new Set(posts.map((p) => p.id));
    const next = liked.filter((i) => ids.has(i));
    if (next.length !== liked.length) { setLiked(next); writeLiked(active.id, next); }
  }, [posts]); // eslint-disable-line react-hooks/exhaustive-deps

  const cool = Math.max(0, Math.ceil((until - now) / 1000));
  const len = Array.from(text).length;

  // 次の投稿に適用される強化（ショップで買った使い切りアイテム）
  const boosts = ITEMS.filter((i) => i.type === "post_modifier" && (stock[i.id] ?? 0) > 0);
  const extraSec = boosts.reduce((s, i) => (i.type === "post_modifier" && i.effectValue.kind === "extend_life" ? s + i.effectValue.value : s), 0);
  const lifeH = Math.min(BASE_LIFE_H + extraSec / 3600, MAX_LIFE_H);

  const submit = async () => {
    if (!active) return;
    setBusy(true); setMsg("");
    try {
      const r = await fetch("/api/posts", { method: "POST", headers: authHeaders(active), body: JSON.stringify({ text }) });
      const j = await readJson(r);
      if (r.ok && j) {
        setText(""); setUntil(Date.now() + j.cooldown * 1000);
        // 使った分の強化アイテムを手元の表示からも減らす（サーバーでも同じ分が減っている）
        const used: string[] = Array.isArray(j.used) ? j.used : [];
        if (used.length) setStock((s) => {
          const n = { ...s };
          used.forEach((id) => { if ((n[id] ?? 0) <= 1) delete n[id]; else n[id] -= 1; });
          return n;
        });
        load(true);                 // 自分の投稿を即反映
        setPollKey((k) => k + 1);   // 次の自動更新タイマーをここから数え直す
      } else {
        setMsg(j?.error ?? srvErr(r));
        if (j?.banned) setBanned(true);
        if (j?.retryAfter) setUntil(Date.now() + j.retryAfter * 1000);
      }
    } catch { setMsg(NET_ERR); }
    finally { setBusy(false); }
  };

  const markLiked = (pid: string) => {
    if (!active) return;
    setLiked((prev) => {
      const n = prev.includes(pid) ? prev : [...prev, pid];
      writeLiked(active.id, n);
      return n;
    });
  };

  const like = async (post: Post) => {
    if (!active) return;
    try {
      const r = await fetch(`/api/posts/${post.id}/like`, { method: "POST", headers: authHeaders(active) });
      if (r.ok) {
        // 再取得せず画面上の数字だけ即時に+1（キャッシュ越しの巻き戻りを避けるためタイマーも数え直す）
        setPosts((ps) => ps.map((x) =>
          x.id === post.id ? { ...x, likes: x.likes + 1, total: x.total + 1 }
          : x.author === post.author ? { ...x, total: x.total + 1 } : x));
        markLiked(post.id);
        setPollKey((k) => k + 1);
      } else if (r.status === 409) {
        markLiked(post.id); // すでにいいね済み（過去のいいねなど）→ 済みとして記録
      } else setMsg((await readJson(r))?.error ?? srvErr(r));
    } catch { setMsg(NET_ERR); }
  };

  if (!ready) return null;
  // 固定中の投稿を最上部に（新しく固定した順）、残りは新しい順。固定が切れた投稿はここで自然に元の位置へ戻る
  const isPin = (p: Post) => p.pinned > now;
  const visible = posts
    .filter((p) => !mutes.includes(p.author))
    .sort((a, b) => Number(isPin(b)) - Number(isPin(a)) || (isPin(a) && isPin(b) ? b.pinned - a.pinned : b.created - a.created));
  const fxOn = fx && fx.until > now ? fx : null;

  return (
    <main className="space-y-16">
      <section>
        {!active ? (
          <AccountForm />
        ) : banned ? (
          <p className="text-xs text-red-500">このアカウントは凍結されています。</p>
        ) : (
          <div className="space-y-3">
            <textarea className="input min-h-[88px] resize-none leading-relaxed" placeholder={`いま、なにしてる？（${lifeH}時間で消えます）`}
              value={text} onChange={(e) => setText(e.target.value)} />
            <div className="flex items-center justify-between">
              <span className={`text-xs tabular-nums ${len > 280 ? "text-red-500" : "text-neutral-400"}`}>{len}/280</span>
              <button className="btn" disabled={busy || cool > 0 || len < 1 || len > 280} onClick={submit}>
                {cool > 0 ? `${cool}秒後に投稿できます` : "投稿"}
              </button>
            </div>
            {boosts.length > 0 && (
              <p className="text-xs leading-relaxed text-emerald-500">
                次の投稿に適用: {boosts.map((b) => b.name).join(" / ")}
              </p>
            )}
            {msg && <p role="alert" className="text-xs leading-relaxed text-red-500">{msg}</p>}
          </div>
        )}
      </section>

      <section className={`space-y-12 ${fxOn ? fxOn.cls : ""}`}>
        {fxOn && (
          <p className="text-center text-xs tracking-widest text-neutral-400">
            「{fxOn.name}」発動中（{fxOn.by}）残り {Math.ceil((fxOn.until - now) / 1000)} 秒
          </p>
        )}
        {visible.length === 0 && <p className="text-center text-xs tracking-widest text-neutral-400">まだ何もありません</p>}
        {visible.map((p) => {
          const isLiked = liked.includes(p.id);
          const pinned = isPin(p);
          return (
            <article key={p.id} className={`space-y-3 ${pinned ? "border-l border-neutral-300 pl-4 dark:border-neutral-700" : ""}`}>
              <div className="flex items-baseline justify-between text-xs">
                <span className="tracking-wider">
                  <span className={`text-neutral-900 dark:text-white ${p.nstyle}`}>{p.author}</span>
                  {p.badge && <Badge value={p.badge} size={16} className="ml-1.5" />}
                  <span className="ml-3 text-neutral-400">♥ {p.total}</span>
                </span>
                <span className="text-neutral-400">
                  {pinned && <span className="mr-3 tracking-widest text-neutral-900 dark:text-white">固定中</span>}
                  {remain(p.expires, now)}
                </span>
              </div>
              <p className={`whitespace-pre-wrap break-words text-[15px] font-light leading-8 ${p.pclass}`}>{p.text}</p>
              <div className="flex gap-6">
                <button className="btn" disabled={!active || banned || isLiked || p.author === active?.id} onClick={() => like(p)}>
                  {isLiked ? "いいね済み" : "いいね"} {p.likes}
                </button>
                {p.author !== active?.id && <button className="btn" onClick={() => mute(p.author)}>ミュート</button>}
              </div>
            </article>
          );
        })}
      </section>
    </main>
  );
}
