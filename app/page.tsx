"use client";
import { useCallback, useEffect, useState } from "react";
import { useStore, authHeaders } from "@/components/Store";
import AccountForm from "@/components/AccountForm";

type Post = { id: string; author: string; text: string; created: number; likes: number; total: number; liked: boolean };
const TTL_MS = 43200 * 1000;

function remain(created: number, now: number) {
  const m = Math.max(0, Math.floor((created + TTL_MS - now) / 60000));
  return m >= 60 ? `残り ${Math.floor(m / 60)}時間${m % 60}分` : `残り ${m}分`;
}

export default function Home() {
  const { ready, active, mutes, mute } = useStore();
  const [posts, setPosts] = useState<Post[]>([]);
  const [text, setText] = useState("");
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [msg, setMsg] = useState("");
  const [banned, setBanned] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch(`/api/posts${active ? `?me=${active.id}` : ""}`, { cache: "no-store" });
    if (r.ok) setPosts((await r.json()).posts);
  }, [active?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [load]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  useEffect(() => {
    setBanned(false); setMsg(""); setUntil(0);
    if (!active) return;
    fetch("/api/me", { headers: authHeaders(active) }).then(async (r) => {
      if (r.status === 401) return setMsg("このアカウントは無効です（設定から削除できます）");
      const j = await r.json();
      setBanned(j.banned);
      setUntil(Date.now() + j.cooldown * 1000);
    });
  }, [active?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const cool = Math.max(0, Math.ceil((until - now) / 1000));
  const len = Array.from(text).length;

  const submit = async () => {
    if (!active) return;
    setBusy(true); setMsg("");
    try {
      const r = await fetch("/api/posts", { method: "POST", headers: authHeaders(active), body: JSON.stringify({ text }) });
      const j = await r.json();
      if (r.ok) { setText(""); setUntil(Date.now() + j.cooldown * 1000); load(); }
      else {
        setMsg(j.error);
        if (j.banned) setBanned(true);
        if (j.retryAfter) setUntil(Date.now() + j.retryAfter * 1000);
      }
    } finally { setBusy(false); }
  };

  const like = async (id: string) => {
    if (!active) return;
    const r = await fetch(`/api/posts/${id}/like`, { method: "POST", headers: authHeaders(active) });
    if (r.ok || r.status === 409) load(); else setMsg((await r.json()).error);
  };

  if (!ready) return null;
  const visible = posts.filter((p) => !mutes.includes(p.author));

  return (
    <main className="space-y-16">
      <section>
        {!active ? (
          <AccountForm />
        ) : banned ? (
          <p className="text-xs text-red-500">このアカウントは凍結されています。</p>
        ) : (
          <div className="space-y-3">
            <textarea className="input min-h-[88px] resize-none leading-relaxed" placeholder="いま、なにしてる？（12時間で消えます）"
              value={text} onChange={(e) => setText(e.target.value)} />
            <div className="flex items-center justify-between">
              <span className={`text-xs tabular-nums ${len > 280 ? "text-red-500" : "text-neutral-400"}`}>{len}/280</span>
              <button className="btn" disabled={busy || cool > 0 || len < 1 || len > 280} onClick={submit}>
                {cool > 0 ? `${cool}秒後に投稿できます` : "投稿"}
              </button>
            </div>
            {msg && <p className="text-xs text-red-500">{msg}</p>}
          </div>
        )}
      </section>

      <section className="space-y-12">
        {visible.length === 0 && <p className="text-center text-xs tracking-widest text-neutral-400">まだ何もありません</p>}
        {visible.map((p) => (
          <article key={p.id} className="space-y-3">
            <div className="flex items-baseline justify-between text-xs">
              <span className="tracking-wider">
                <span className="text-neutral-900 dark:text-white">{p.author}</span>
                <span className="ml-3 text-neutral-400">♥ {p.total}</span>
              </span>
              <span className="text-neutral-400">{remain(p.created, now)}</span>
            </div>
            <p className="whitespace-pre-wrap break-words text-[15px] font-light leading-8">{p.text}</p>
            <div className="flex gap-6">
              <button className="btn" disabled={!active || banned || p.liked || p.author === active?.id} onClick={() => like(p.id)}>
                {p.liked ? "いいね済み" : "いいね"} {p.likes}
              </button>
              {p.author !== active?.id && <button className="btn" onClick={() => mute(p.author)}>ミュート</button>}
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}
