"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useStore, authHeaders } from "@/components/Store";
import { ITEMS, TYPE_LABEL, type ShopItem } from "@/lib/shop";

type ShopState = {
  balance: number;
  owned: string[];
  equipped: { badge: string | null; name_style: string | null };
  stock: Record<string, number>;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function readJson(r: Response): Promise<any | null> {
  const t = await r.text();
  try { return JSON.parse(t); } catch { return null; }
}
const NET_ERR = "通信エラー: サーバーに接続できませんでした";
const srvErr = (r: Response) => `サーバーエラー（HTTP ${r.status}）: 詳細はVercelのLogsを確認してください`;

export default function Shop() {
  const { ready, active } = useStore();
  const [st, setSt] = useState<ShopState | null>(null);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState("");

  const refresh = useCallback(async () => {
    if (!active) return;
    try {
      const r = await fetch("/api/shop", { headers: authHeaders(active), cache: "no-store" });
      const j = await readJson(r);
      if (r.ok && j) { setSt(j); setErr(""); }
      else if (r.status === 401) setErr("認証エラー: このアカウントは無効です（設定から削除して作り直してください）");
      else setErr(j?.error ?? srvErr(r));
    } catch { setErr(NET_ERR); }
  }, [active]);

  useEffect(() => { setSt(null); setNote(""); refresh(); }, [refresh]);

  const buy = async (item: ShopItem) => {
    if (!active || busy) return;
    if (!confirm(`「${item.name}」を ${item.price} いいねで購入しますか？`)) return;
    setBusy(item.id); setErr(""); setNote("");
    try {
      const r = await fetch("/api/shop/buy", { method: "POST", headers: authHeaders(active), body: JSON.stringify({ itemId: item.id }) });
      const j = await readJson(r);
      if (r.ok && j?.ok) {
        if (item.type === "timeline_effect") { try { sessionStorage.setItem("east_fresh", "1"); } catch {} }
        setNote(
          item.type === "timeline_effect" ? `「${item.name}」を発動しました！ホームで確認できます`
          : item.type === "post_modifier" ? `「${item.name}」を入手しました。次の投稿に自動で適用されます`
          : `「${item.name}」を購入して装備しました`
        );
        await refresh();
      } else setErr(j?.error ?? srvErr(r));
    } catch { setErr(NET_ERR); }
    finally { setBusy(""); }
  };

  const equip = async (slot: "badge" | "name_style", itemId: string | null) => {
    if (!active || busy) return;
    setBusy(`eq:${slot}`); setErr(""); setNote("");
    try {
      const r = await fetch("/api/shop/equip", { method: "POST", headers: authHeaders(active), body: JSON.stringify({ slot, itemId }) });
      const j = await readJson(r);
      if (r.ok) await refresh();
      else setErr(j?.error ?? srvErr(r));
    } catch { setErr(NET_ERR); }
    finally { setBusy(""); }
  };

  if (!ready) return null;
  if (!active)
    return (
      <main className="space-y-6">
        <p className="text-xs text-neutral-400">ショップを使うにはアカウントが必要です。</p>
        <Link href="/" className="btn">ホームで作成する</Link>
      </main>
    );

  const shown = ITEMS.filter((i) => !i.hidden);

  return (
    <main className="space-y-14">
      <section className="flex items-baseline justify-between">
        <h2 className="text-xs tracking-[0.3em] text-neutral-400">ショップ</h2>
        <p className="text-sm tabular-nums">
          <span className="mr-2 text-xs text-neutral-400">所持いいね</span>
          ♥ {st ? st.balance : "…"}
        </p>
      </section>

      {note && <p role="status" className="text-xs leading-relaxed text-emerald-500">{note}</p>}
      {err && <p role="alert" className="text-xs leading-relaxed text-red-500">{err}</p>}

      <section className="space-y-12">
        {shown.length === 0 && <p className="text-center text-xs tracking-widest text-neutral-400">いま売っているものはありません</p>}
        {shown.map((it) => {
          const owned = !it.isConsumable && !!st?.owned.includes(it.id);
          const count = it.isConsumable ? st?.stock[it.id] ?? 0 : 0;
          const equippedNow = (it.type === "badge" || it.type === "name_style") && st?.equipped[it.type] === it.id;
          const short = !!st && st.balance < it.price;
          return (
            <article key={it.id} className="space-y-3">
              <div className="flex items-baseline justify-between text-xs">
                <span className="tracking-wider">
                  <span className="text-neutral-900 dark:text-white">{it.name}</span>
                  <span className="ml-3 text-neutral-400">{TYPE_LABEL[it.type]}</span>
                </span>
                <span className="tabular-nums text-neutral-900 dark:text-white">♥ {it.price}</span>
              </div>

              <p className="text-[15px] font-light leading-8">{it.description}</p>

              {(it.type === "badge" || it.type === "name_style") && (
                <p className="text-xs text-neutral-400">
                  プレビュー:{" "}
                  <span className={`text-neutral-900 dark:text-white ${it.type === "name_style" ? it.effectValue : ""}`}>sample</span>
                  {it.type === "badge" && <span className="ml-1.5">{it.effectValue}</span>}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-6">
                {owned ? (
                  <>
                    <span className="text-xs tracking-widest text-neutral-400">所有済み</span>
                    {(it.type === "badge" || it.type === "name_style") && (
                      equippedNow
                        ? <button className="btn" disabled={!!busy} onClick={() => equip(it.type as "badge" | "name_style", null)}>装備中（外す）</button>
                        : <button className="btn" disabled={!!busy} onClick={() => equip(it.type as "badge" | "name_style", it.id)}>装備する</button>
                    )}
                  </>
                ) : (
                  <button className="btn" disabled={!st || short || !!busy} onClick={() => buy(it)}>
                    {busy === it.id ? "処理中…" : short ? "いいねが足りません" : "購入"}
                  </button>
                )}
                {it.isConsumable && count > 0 && (
                  <span className="text-xs tracking-widest text-neutral-400">
                    {it.type === "post_modifier" ? `次の投稿に適用待ち ×${count}` : ""}
                  </span>
                )}
              </div>
            </article>
          );
        })}
      </section>

      <p className="text-xs leading-relaxed text-neutral-400">
        購入すると価格分の累計いいねが減ります。バッジ・名前装飾は「投稿した時点」の装備が、その投稿に表示されます。
        使い切りの投稿アイテムは、次の投稿でまとめて適用されます。
      </p>
    </main>
  );
}
