"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useStore, authHeaders } from "@/components/Store";
import Badge, { Badges } from "@/components/Badge";
import { ITEMS, MAX_BADGES, findItem, badgeValuesOf, type ShopItem } from "@/lib/shop";

type ShopState = {
  balance: number;
  owned: string[];
  equipped: { badge: string | null; badges: string[]; name_style: string | null };
  stock: Record<string, number>;
};
type Tab = "shop" | "mine";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function readJson(r: Response): Promise<any | null> {
  const t = await r.text();
  try { return JSON.parse(t); } catch { return null; }
}
const NET_ERR = "通信エラー: サーバーに接続できませんでした";
const srvErr = (r: Response) => `サーバーエラー（HTTP ${r.status}）: 詳細はVercelのLogsを確認してください`;

const OTHER_SECTIONS: { type: ShopItem["type"]; title: string }[] = [
  { type: "name_style", title: "名前装飾" },
  { type: "post_modifier", title: "投稿強化" },
  { type: "timeline_effect", title: "タイムライン演出" },
];

const H3 = "border-b border-neutral-200 pb-2 text-xs tracking-[0.3em] text-neutral-400 dark:border-neutral-800";

export default function Shop() {
  const { ready, active } = useStore();
  const [st, setSt] = useState<ShopState | null>(null);
  const [tab, setTab] = useState<Tab>("shop");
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
          : item.type === "post_modifier" ? `「${item.name}」を購入しました。次の投稿に自動で適用されます`
          : item.type === "badge" && j.equipped === false ? `「${item.name}」を購入しました。装備枠（${MAX_BADGES}個）がいっぱいなので、持ち物から付け替えてください`
          : `「${item.name}」を購入して装備しました（持ち物に入りました）`
        );
        await refresh();
      } else {
        setErr(j?.error ?? srvErr(r));
        if (r.status === 400 || r.status === 409) await refresh(); // 残高・所有状況が食い違っていたら最新にする
      }
    } catch { setErr(NET_ERR); }
    finally { setBusy(""); }
  };

  // バッジの装備（最大5個）。画面はすぐ更新し、失敗したら元に戻す
  const saveBadges = async (ids: string[]) => {
    if (!active || !st) return;
    const prev = st;
    setSt({ ...st, equipped: { ...st.equipped, badges: ids, badge: ids[0] ?? null } });
    setErr(""); setNote("");
    try {
      const r = await fetch("/api/shop/equip", { method: "POST", headers: authHeaders(active), body: JSON.stringify({ slot: "badge", itemIds: ids }) });
      if (!r.ok) { const j = await readJson(r); setSt(prev); setErr(j?.error ?? srvErr(r)); }
    } catch { setSt(prev); setErr(NET_ERR); }
  };

  const toggleBadge = (id: string) => {
    if (!st) return;
    const cur = st.equipped.badges;
    if (cur.includes(id)) return saveBadges(cur.filter((x) => x !== id));
    if (cur.length >= MAX_BADGES) { setErr(`バッジは最大${MAX_BADGES}個までです。先に1つ外してください`); setNote(""); return; }
    return saveBadges([...cur, id]);
  };

  const equipStyle = async (itemId: string | null) => {
    if (!active || busy) return;
    setBusy("eq:style"); setErr(""); setNote("");
    try {
      const r = await fetch("/api/shop/equip", { method: "POST", headers: authHeaders(active), body: JSON.stringify({ slot: "name_style", itemId }) });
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

  const ownedSet = new Set(st?.owned ?? []);
  const myBadgeIds = st?.equipped.badges ?? [];
  const styleItem = findItem(st?.equipped.name_style);
  const styleCls = styleItem?.type === "name_style" ? styleItem.effectValue : "";

  // ショップ：売り物（バッジは未所有のみ）／持ち物：所有済み・在庫（販売終了の旧商品も含む）
  const shopBadges = ITEMS.filter((i) => i.type === "badge" && !i.hidden && !ownedSet.has(i.id));
  const ownedBadges = ITEMS.filter((i) => i.type === "badge" && ownedSet.has(i.id));
  const ownedStyles = ITEMS.filter((i) => i.type === "name_style" && ownedSet.has(i.id));
  const stockItems = ITEMS.filter((i) => i.isConsumable && (st?.stock[i.id] ?? 0) > 0);
  const mineCount = ownedBadges.length + ownedStyles.length + stockItems.length;

  const tabBtn = (t: Tab, label: string) => (
    <button
      onClick={() => { setTab(t); setErr(""); setNote(""); }}
      className={`border-b pb-1 text-xs tracking-widest transition-colors ${
        tab === t ? "border-neutral-900 text-neutral-900 dark:border-white dark:text-white" : "border-transparent text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
      }`}
    >
      {label}
    </button>
  );

  // 横長の1行（バッジ以外の商品用）
  const row = (it: ShopItem) => {
    const short = !!st && st.balance < it.price;
    const count = it.isConsumable ? st?.stock[it.id] ?? 0 : 0;
    return (
      <li key={it.id} className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline gap-3 text-xs">
            <span className="tracking-wider text-neutral-900 dark:text-white">{it.name}</span>
            {count > 0 && it.type === "post_modifier" && <span className="text-emerald-500">所持 ×{count}</span>}
          </p>
          <p className="mt-1 text-[13px] font-light leading-6 text-neutral-500 dark:text-neutral-400">{it.description}</p>
          {it.type === "name_style" && (
            <p className="mt-1 text-xs text-neutral-400">表示例: <span className={`text-neutral-900 dark:text-white ${it.effectValue}`}>{active.id}</span></p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className="text-xs tabular-nums text-neutral-900 dark:text-white">♥ {it.price}</span>
          <button className="btn" disabled={!st || short || !!busy} onClick={() => buy(it)}>
            {busy === it.id ? "処理中…" : short ? "足りません" : "購入"}
          </button>
        </div>
      </li>
    );
  };

  return (
    <main className="space-y-10">
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <div className="flex gap-8">{tabBtn("shop", "ショップ")}{tabBtn("mine", `持ち物${st ? `（${mineCount}）` : ""}`)}</div>
          <p className="text-sm tabular-nums">
            <span className="mr-2 text-xs text-neutral-400">所持いいね</span>♥ {st ? st.balance : "…"}
          </p>
        </div>
        <p className="text-xs tracking-wider text-neutral-400">
          <span className={`text-neutral-900 dark:text-white ${styleCls}`}>{active.id}</span>
          <Badges values={badgeValuesOf(myBadgeIds)} size={16} className="ml-1.5" />
        </p>
      </section>

      {note && <p role="status" className="text-xs leading-relaxed text-emerald-500">{note}</p>}
      {err && <p role="alert" className="text-xs leading-relaxed text-red-500">{err}</p>}

      {/* ====================== ショップ ====================== */}
      {tab === "shop" && (
        <>
          <section className="space-y-6">
            <h3 className={H3}>バッジ<span className="ml-3 normal-case tracking-normal">（未購入 {shopBadges.length}種）</span></h3>
            {shopBadges.length === 0 ? (
              <p className="text-xs leading-relaxed text-neutral-400">いま買えるバッジは、すべて購入済みです。</p>
            ) : (
              <ul className="grid grid-cols-3 gap-x-3 gap-y-7 sm:grid-cols-4">
                {shopBadges.map((it) => {
                  const short = !!st && st.balance < it.price;
                  return (
                    <li key={it.id} className="flex flex-col items-center gap-1.5 text-center">
                      <Badge value={it.type === "badge" ? it.effectValue : ""} size={44} label={it.name} />
                      <span className="text-[11px] leading-tight text-neutral-900 dark:text-white">{it.name.replace(/バッジ$/, "")}</span>
                      <span className="text-[11px] tabular-nums text-neutral-400">♥ {it.price}</span>
                      <button className="btn text-[11px]" disabled={!st || short || !!busy} onClick={() => buy(it)} title={it.description}>
                        {busy === it.id ? "…" : short ? "足りない" : "購入"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {OTHER_SECTIONS.map(({ type, title }) => {
            const items = ITEMS.filter((i) => i.type === type && !i.hidden && (i.isConsumable || !ownedSet.has(i.id)));
            if (!items.length) return null;
            return (
              <section key={type} className="space-y-6">
                <h3 className={H3}>{title}</h3>
                <ul className="space-y-6">{items.map(row)}</ul>
              </section>
            );
          })}

          <p className="text-xs leading-relaxed text-neutral-400">
            購入すると価格分の累計いいねが減ります。買ったものは「持ち物」に入ります。バッジは最大{MAX_BADGES}個まで同時に付けられ、購入時に空きがあれば自動で装備されます。
            投稿強化は「次に投稿する1件」に自動で適用されます。
          </p>
        </>
      )}

      {/* ====================== 持ち物 ====================== */}
      {tab === "mine" && (
        <>
          {st && mineCount === 0 && (
            <p className="text-xs leading-relaxed text-neutral-400">
              まだ何も持っていません。<button className="underline" onClick={() => setTab("shop")}>ショップ</button>で買ってみましょう。
            </p>
          )}

          {ownedBadges.length > 0 && (
            <>
              <section className="space-y-5">
                <h3 className={H3}>装備中のバッジ<span className="ml-3 tabular-nums normal-case tracking-normal">{myBadgeIds.length} / {MAX_BADGES}</span></h3>
                <ul className="flex gap-3">
                  {Array.from({ length: MAX_BADGES }, (_, i) => {
                    const id = myBadgeIds[i];
                    const it = findItem(id);
                    return (
                      <li key={i}>
                        {it?.type === "badge" ? (
                          <button
                            onClick={() => toggleBadge(it.id)}
                            title={`${it.name}（タップで外す）`}
                            className="flex h-12 w-12 items-center justify-center rounded border border-neutral-300 transition-colors hover:border-red-500 dark:border-neutral-700"
                          >
                            <Badge value={it.effectValue} size={32} label={it.name} />
                          </button>
                        ) : (
                          <span className="flex h-12 w-12 items-center justify-center rounded border border-dashed border-neutral-200 dark:border-neutral-800" />
                        )}
                      </li>
                    );
                  })}
                </ul>
                <p className="text-xs text-neutral-400">下のバッジをタップで付け外し。装備中の枠をタップで外せます。</p>
              </section>

              <section className="space-y-5">
                <h3 className={H3}>所持バッジ<span className="ml-3 tabular-nums normal-case tracking-normal">{ownedBadges.length}種</span></h3>
                <ul className="grid grid-cols-4 gap-x-2 gap-y-5 sm:grid-cols-5">
                  {ownedBadges.map((it) => {
                    const on = myBadgeIds.includes(it.id);
                    return (
                      <li key={it.id}>
                        <button
                          onClick={() => toggleBadge(it.id)}
                          title={it.name}
                          className={`flex w-full flex-col items-center gap-1 rounded border px-1 py-2 transition-colors ${
                            on ? "border-neutral-900 dark:border-white" : "border-transparent hover:border-neutral-300 dark:hover:border-neutral-700"
                          }`}
                        >
                          <Badge value={it.type === "badge" ? it.effectValue : ""} size={36} label={it.name} />
                          <span className="line-clamp-2 text-[10px] leading-tight text-neutral-500 dark:text-neutral-400">{it.name.replace(/バッジ$/, "")}</span>
                          <span className={`text-[10px] ${on ? "text-emerald-500" : "text-transparent"}`}>装備中</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </>
          )}

          {ownedStyles.length > 0 && (
            <section className="space-y-5">
              <h3 className={H3}>名前装飾</h3>
              <ul className="space-y-4">
                {ownedStyles.map((it) => {
                  const on = st?.equipped.name_style === it.id;
                  return (
                    <li key={it.id} className="flex items-center justify-between text-xs">
                      <span className="tracking-wider text-neutral-900 dark:text-white">{it.name}</span>
                      <button className="btn" disabled={!!busy} onClick={() => equipStyle(on ? null : it.id)}>{on ? "装備中（外す）" : "装備する"}</button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {stockItems.length > 0 && (
            <section className="space-y-5">
              <h3 className={H3}>使い切りアイテム</h3>
              <ul className="space-y-4">
                {stockItems.map((it) => (
                  <li key={it.id} className="flex items-baseline justify-between gap-4 text-xs">
                    <span className="tracking-wider text-neutral-900 dark:text-white">{it.name}</span>
                    <span className="shrink-0 tabular-nums text-emerald-500">
                      ×{st?.stock[it.id]}{it.type === "post_modifier" ? "（次の投稿に適用）" : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </main>
  );
}
